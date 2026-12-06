import { z } from 'zod';
export declare const createTaskSchema: z.ZodObject<{
    body: z.ZodObject<{
        title: z.ZodString;
        dueDate: z.ZodOptional<z.ZodString>;
        priority: z.ZodDefault<z.ZodEnum<["LOW", "MEDIUM", "HIGH"]>>;
    }, "strip", z.ZodTypeAny, {
        priority: "LOW" | "MEDIUM" | "HIGH";
        title: string;
        dueDate?: string | undefined;
    }, {
        title: string;
        priority?: "LOW" | "MEDIUM" | "HIGH" | undefined;
        dueDate?: string | undefined;
    }>;
}, "strip", z.ZodTypeAny, {
    body: {
        priority: "LOW" | "MEDIUM" | "HIGH";
        title: string;
        dueDate?: string | undefined;
    };
}, {
    body: {
        title: string;
        priority?: "LOW" | "MEDIUM" | "HIGH" | undefined;
        dueDate?: string | undefined;
    };
}>;
export declare const updateTaskSchema: z.ZodObject<{
    params: z.ZodObject<{
        id: z.ZodString;
    }, "strip", z.ZodTypeAny, {
        id: string;
    }, {
        id: string;
    }>;
    body: z.ZodObject<{
        title: z.ZodOptional<z.ZodString>;
        dueDate: z.ZodNullable<z.ZodOptional<z.ZodString>>;
        priority: z.ZodOptional<z.ZodEnum<["LOW", "MEDIUM", "HIGH"]>>;
        status: z.ZodOptional<z.ZodEnum<["ACTIVE", "COMPLETED"]>>;
    }, "strip", z.ZodTypeAny, {
        priority?: "LOW" | "MEDIUM" | "HIGH" | undefined;
        status?: "ACTIVE" | "COMPLETED" | undefined;
        title?: string | undefined;
        dueDate?: string | null | undefined;
    }, {
        priority?: "LOW" | "MEDIUM" | "HIGH" | undefined;
        status?: "ACTIVE" | "COMPLETED" | undefined;
        title?: string | undefined;
        dueDate?: string | null | undefined;
    }>;
}, "strip", z.ZodTypeAny, {
    body: {
        priority?: "LOW" | "MEDIUM" | "HIGH" | undefined;
        status?: "ACTIVE" | "COMPLETED" | undefined;
        title?: string | undefined;
        dueDate?: string | null | undefined;
    };
    params: {
        id: string;
    };
}, {
    body: {
        priority?: "LOW" | "MEDIUM" | "HIGH" | undefined;
        status?: "ACTIVE" | "COMPLETED" | undefined;
        title?: string | undefined;
        dueDate?: string | null | undefined;
    };
    params: {
        id: string;
    };
}>;
export declare const taskIdSchema: z.ZodObject<{
    params: z.ZodObject<{
        id: z.ZodString;
    }, "strip", z.ZodTypeAny, {
        id: string;
    }, {
        id: string;
    }>;
}, "strip", z.ZodTypeAny, {
    params: {
        id: string;
    };
}, {
    params: {
        id: string;
    };
}>;
//# sourceMappingURL=task.validators.d.ts.map