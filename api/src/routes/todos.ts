import { Router, type Request } from 'express';
import { ApiError } from '../lib/errors';
import { parsePaginationQuery } from '../lib/paginationValidation';
import { isUuid, parseTodoWriteInput } from '../lib/todoValidation';
import { createTodo, deleteTodo, getTodo, listTodos, updateTodo } from '../services/todoService';

export const todosRouter = Router();

function readDescription(req: Request): string {
  const parsed = parseTodoWriteInput(req.body);
  if (!parsed.success) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Invalid request body', parsed.fieldErrors);
  }
  return parsed.data.description;
}

function readTodoId(req: Request): string {
  const rawId = req.params.todoId;
  const todoId = typeof rawId === 'string' ? rawId : '';
  if (!todoId || !isUuid(todoId)) {
    throw new ApiError(404, 'NOT_FOUND', 'TODO not found');
  }
  return todoId;
}

todosRouter.get('/', async (req, res) => {
  const parsed = parsePaginationQuery(req.query);
  if (!parsed.success) {
    throw new ApiError(
      400,
      'VALIDATION_ERROR',
      'Invalid pagination parameters',
      parsed.fieldErrors,
    );
  }
  const todos = await listTodos(parsed.data);
  res.status(200).json(todos);
});

todosRouter.post('/', async (req, res) => {
  const description = readDescription(req);
  const todo = await createTodo(description);
  res.status(201).json(todo);
});

todosRouter.get('/:todoId', async (req, res) => {
  const todoId = readTodoId(req);
  const todo = await getTodo(todoId);
  res.status(200).json(todo);
});

todosRouter.patch('/:todoId', async (req, res) => {
  const todoId = readTodoId(req);
  const description = readDescription(req);
  const todo = await updateTodo(todoId, description);
  res.status(200).json(todo);
});

todosRouter.delete('/:todoId', async (req, res) => {
  const todoId = readTodoId(req);
  await deleteTodo(todoId);
  res.status(204).send();
});
