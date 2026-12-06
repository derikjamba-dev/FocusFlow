"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.validateRequest = validateRequest;
const zod_1 = require("zod");
const errors_1 = require("../utils/errors");
function validateRequest(schema) {
    return async (req, res, next) => {
        try {
            await schema.parseAsync({
                body: req.body,
                query: req.query,
                params: req.params,
            });
            next();
        }
        catch (error) {
            if (error instanceof zod_1.z.ZodError) {
                next(new errors_1.ValidationError('Validation failed', error.errors));
            }
            else {
                next(error);
            }
        }
    };
}
//# sourceMappingURL=validate.js.map