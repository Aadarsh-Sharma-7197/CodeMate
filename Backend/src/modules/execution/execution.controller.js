import * as executionService from "./execution.service.js";

export async function create(req, res, next) {
  try {
    const job = await executionService.submitExecution(
      req.workspace.id,
      req.user.id,
      req.body,
      { requestId: req.requestId || null }
    );
    res.status(202).json({ success: true, data: { job } });
  } catch (err) {
    next(err);
  }
}

export async function cancel(req, res, next) {
  try {
    const job = await executionService.cancelExecution(
      req.workspace.id,
      req.params.executionId,
      req.user.id,
      req.membership.role
    );
    res.status(200).json({ success: true, data: { job } });
  } catch (err) {
    next(err);
  }
}

export async function list(req, res, next) {
  try {
    const jobs = await executionService.listExecutions(req.workspace.id);
    res.status(200).json({ success: true, data: { jobs } });
  } catch (err) {
    next(err);
  }
}

export async function getById(req, res, next) {
  try {
    const job = await executionService.getExecution(req.workspace.id, req.params.executionId);
    res.status(200).json({ success: true, data: { job } });
  } catch (err) {
    next(err);
  }
}
