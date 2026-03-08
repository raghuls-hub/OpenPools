"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ConflictError = exports.ValidationError = exports.ForbiddenError = exports.NotFoundError = exports.AppError = void 0;
exports.errorHandler = errorHandler;
exports.notFoundHandler = notFoundHandler;
const zod_1 = require("zod");
const logger_1 = require("../utils/logger");
class AppError extends Error {
    statusCode;
    message;
    code;
    details;
    constructor(statusCode, message, code, details) {
        super(message);
        this.statusCode = statusCode;
        this.message = message;
        this.code = code;
        this.details = details;
        this.name = "AppError";
    }
}
exports.AppError = AppError;
class NotFoundError extends AppError {
    constructor(resource = "Resource") {
        super(404, `${resource} not found`);
    }
}
exports.NotFoundError = NotFoundError;
class ForbiddenError extends AppError {
    constructor(message = "Forbidden") {
        super(403, message);
    }
}
exports.ForbiddenError = ForbiddenError;
class ValidationError extends AppError {
    constructor(message = "Validation error", details) {
        super(400, message, "VALIDATION_ERROR", details);
    }
}
exports.ValidationError = ValidationError;
class ConflictError extends AppError {
    constructor(message = "Conflict") {
        super(409, message);
    }
}
exports.ConflictError = ConflictError;
function errorHandler(err, req, res, _next) {
    // Zod validation errors
    if (err instanceof zod_1.ZodError) {
        res.status(400).json({
            detail: "Validation error",
            code: "VALIDATION_ERROR",
            errors: err.flatten().fieldErrors,
        });
        return;
    }
    // Known app errors
    if (err instanceof AppError) {
        res.status(err.statusCode).json({
            detail: err.message,
            code: err.code,
            ...(err.details ? { errors: err.details } : {}),
        });
        return;
    }
    // Unknown errors
    logger_1.logger.error("Unhandled error", { error: err, path: req.path, method: req.method });
    res.status(500).json({ detail: "Internal server error" });
}
function notFoundHandler(_req, res) {
    res.status(404).json({ detail: "Route not found" });
}
//# sourceMappingURL=errorHandler.js.map