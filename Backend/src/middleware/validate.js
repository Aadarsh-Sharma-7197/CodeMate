import { BadRequestError } from "../errors/AppError.js";

export function validate(schemas) {
  return (req, _res, next) => {
    try {
      if (schemas.params) {
        req.params = schemas.params.parse(req.params);
      }
      if (schemas.query) {
        req.query = schemas.query.parse(req.query);
      }
      if (schemas.body) {
        req.body = schemas.body.parse(req.body);
      }
      next();
    } catch (err) {
      if (err?.name === "ZodError") {
        const details = err.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        }));
        return next(new BadRequestError("Validation failed", details, "VALIDATION_ERROR"));
      }
      next(err);
    }
  };
}
