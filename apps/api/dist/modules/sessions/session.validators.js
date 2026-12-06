"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.completeSessionSchema = exports.startSessionSchema = void 0;
const zod_1 = require("zod");
exports.startSessionSchema = zod_1.z.object({
    body: zod_1.z.object({
        taskId: zod_1.z.string().cuid().optional(),
    }),
});
exports.completeSessionSchema = zod_1.z.object({
    params: zod_1.z.object({
        id: zod_1.z.string().cuid(),
    }),
});
//# sourceMappingURL=session.validators.js.map