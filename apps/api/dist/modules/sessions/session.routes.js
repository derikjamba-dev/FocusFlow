"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const validate_1 = require("../../shared/middleware/validate");
const session_controller_1 = require("./session.controller");
const session_validators_1 = require("./session.validators");
const router = (0, express_1.Router)();
const controller = new session_controller_1.SessionController();
router.post('/', (0, validate_1.validateRequest)(session_validators_1.startSessionSchema), controller.startSession.bind(controller));
router.post('/:id/complete', (0, validate_1.validateRequest)(session_validators_1.completeSessionSchema), controller.completeSession.bind(controller));
router.get('/', controller.getSessions.bind(controller));
router.get('/:id', controller.getSessionById.bind(controller));
exports.default = router;
//# sourceMappingURL=session.routes.js.map