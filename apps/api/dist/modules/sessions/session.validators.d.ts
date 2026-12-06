import { z } from 'zod';
export declare const startSessionSchema: z.ZodObject<{
    body: z.ZodObject<{
        taskId: z.ZodOptional<z.ZodString>;
    }, "strip", z.ZodTypeAny, {
        taskId?: string | undefined;
    }, {
        taskId?: string | undefined;
    }>;
}, "strip", z.ZodTypeAny, {
    body: {
        taskId?: string | undefined;
    };
}, {
    body: {
        taskId?: string | undefined;
    };
}>;
export declare const completeSessionSchema: z.ZodObject<{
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
//# sourceMappingURL=session.validators.d.ts.map