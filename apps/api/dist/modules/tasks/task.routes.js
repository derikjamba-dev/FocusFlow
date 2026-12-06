"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const task_controller_1 = require("./task.controller");
const validate_1 = require("../../shared/middleware/validate");
const rate_limit_1 = require("../../shared/middleware/rate-limit");
const task_validators_1 = require("./task.validators");
const router = (0, express_1.Router)();
router.get('/', rate_limit_1.apiRateLimit, task_controller_1.taskController.getTasks.bind(task_controller_1.taskController));
router.get('/next', rate_limit_1.apiRateLimit, task_controller_1.taskController.getNextTask.bind(task_controller_1.taskController));
router.get('/completed-today', rate_limit_1.apiRateLimit, task_controller_1.taskController.getCompletedToday.bind(task_controller_1.taskController));
router.get('/overdue', rate_limit_1.apiRateLimit, task_controller_1.taskController.getOverdue.bind(task_controller_1.taskController));
router.get('/:id', rate_limit_1.apiRateLimit, (0, validate_1.validateRequest)(task_validators_1.taskIdSchema), task_controller_1.taskController.getTask.bind(task_controller_1.taskController));
router.post('/', rate_limit_1.taskCreationLimit, (0, validate_1.validateRequest)(task_validators_1.createTaskSchema), task_controller_1.taskController.createTask.bind(task_controller_1.taskController));
router.patch('/:id', rate_limit_1.apiRateLimit, (0, validate_1.validateRequest)(task_validators_1.updateTaskSchema), task_controller_1.taskController.updateTask.bind(task_controller_1.taskController));
router.delete('/:id', rate_limit_1.apiRateLimit, (0, validate_1.validateRequest)(task_validators_1.taskIdSchema), task_controller_1.taskController.deleteTask.bind(task_controller_1.taskController));
router.post('/:id/complete', rate_limit_1.apiRateLimit, (0, validate_1.validateRequest)(task_validators_1.taskIdSchema), task_controller_1.taskController.completeTask.bind(task_controller_1.taskController));
exports.default = router;
//# sourceMappingURL=task.routes.js.map