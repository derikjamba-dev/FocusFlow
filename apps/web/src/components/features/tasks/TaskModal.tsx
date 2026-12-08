'use client';
import { useState } from 'react';
import { Modal } from '../../ui/Modal';
import { Input } from '../../ui/Input';
import { Button } from '../../ui/Button';
import { useCreateProject, useCreateTask, useProjects } from '../../../lib/hooks/use-tasks';

interface TaskModalProps {
  open: boolean;
  onClose: () => void;
}

export function TaskModal({ open, onClose }: TaskModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState('MEDIUM');
  const [dueDate, setDueDate] = useState('');
  const [tags, setTags] = useState('');
  const [projectId, setProjectId] = useState('');
  const [recurrence, setRecurrence] = useState('NONE');
  const [newProject, setNewProject] = useState('');
  const [error, setError] = useState('');

  const createTask = useCreateTask();
  const createProject = useCreateProject();
  const { data: projects = [] } = useProjects();

  const reset = () => {
    setTitle('');
    setDescription('');
    setPriority('MEDIUM');
    setDueDate('');
    setTags('');
    setProjectId('');
    setRecurrence('NONE');
    setError('');
  };

  const handleCreateProject = () => {
    const name = newProject.trim();
    if (!name) return;
    createProject.mutate(
      { name },
      {
        onSuccess: (res) => {
          setProjectId(res.data.data.id);
          setNewProject('');
        },
      },
    );
  };

  const handleSubmit = () => {
    if (!title.trim()) { setError('Title is required'); return; }
    createTask.mutate(
      {
        title: title.trim(),
        description: description.trim() || undefined,
        priority: priority as 'LOW' | 'MEDIUM' | 'HIGH',
        dueDate: dueDate ? new Date(`${dueDate}T12:00:00`).toISOString() : undefined,
        tags: tags
          .split(',')
          .map((tag) => tag.trim())
          .filter(Boolean)
          .slice(0, 10),
        projectId: projectId || undefined,
        recurrence: recurrence as 'NONE' | 'DAILY' | 'WEEKLY' | 'MONTHLY',
      },
      {
        onSuccess: () => {
          reset();
          onClose();
        },
        onError: () => setError('Failed to create task'),
      },
    );
  };

  return (
    <Modal open={open} onClose={onClose} title="New Task">
      <div className="p-5 space-y-4">
        <Input
          label="Title"
          placeholder="What needs to be done?"
          value={title}
          onChange={(e) => { setTitle(e.target.value); setError(''); }}
          error={error}
          autoFocus
          onKeyDown={(e) => { if (e.key === 'Enter') handleSubmit(); }}
        />

        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-medium text-muted uppercase tracking-wide">Description</label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={2}
            maxLength={4000}
            placeholder="Optional details"
            className="w-full resize-none rounded-lg border border-border bg-card px-3 py-2.5 text-sm text-text placeholder:text-muted outline-none focus:border-accent/60 transition-colors"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-muted uppercase tracking-wide">Priority</label>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
              className="bg-card border border-border rounded-lg px-3 py-2.5 text-sm text-text outline-none focus:border-accent/60 transition-colors"
            >
              <option value="HIGH">High</option>
              <option value="MEDIUM">Medium</option>
              <option value="LOW">Low</option>
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-muted uppercase tracking-wide">Due Date</label>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="bg-card border border-border rounded-lg px-3 py-2.5 text-sm text-text outline-none focus:border-accent/60 transition-colors [color-scheme:dark]"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-muted uppercase tracking-wide">Project</label>
            <select
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
              className="bg-card border border-border rounded-lg px-3 py-2.5 text-sm text-text outline-none focus:border-accent/60 transition-colors"
            >
              <option value="">No project</option>
              {projects.map((project) => (
                <option key={project.id} value={project.id}>{project.name}</option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-muted uppercase tracking-wide">Repeats</label>
            <select
              value={recurrence}
              onChange={(e) => setRecurrence(e.target.value)}
              className="bg-card border border-border rounded-lg px-3 py-2.5 text-sm text-text outline-none focus:border-accent/60 transition-colors"
            >
              <option value="NONE">Never</option>
              <option value="DAILY">Daily</option>
              <option value="WEEKLY">Weekly</option>
              <option value="MONTHLY">Monthly</option>
            </select>
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-medium text-muted uppercase tracking-wide">Tags</label>
          <input
            value={tags}
            onChange={(e) => setTags(e.target.value)}
            placeholder="deep-work, study, admin"
            className="bg-card border border-border rounded-lg px-3 py-2.5 text-sm text-text placeholder:text-muted outline-none focus:border-accent/60 transition-colors"
          />
        </div>

        <div className="flex items-center gap-2">
          <input
            value={newProject}
            onChange={(e) => setNewProject(e.target.value)}
            placeholder="New project name"
            className="flex-1 bg-card border border-border rounded-lg px-3 py-2 text-xs text-text placeholder:text-muted outline-none focus:border-accent/60"
          />
          <Button
            size="sm"
            onClick={handleCreateProject}
            loading={createProject.isPending}
            disabled={!newProject.trim()}
          >
            Add project
          </Button>
        </div>
      </div>
      <div className="flex justify-end gap-2.5 px-5 py-4 border-t border-border">
        <Button variant="ghost" onClick={onClose}>Cancel</Button>
        <Button variant="primary" onClick={handleSubmit} loading={createTask.isPending}>
          Add Task
        </Button>
      </div>
    </Modal>
  );
}
