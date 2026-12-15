import type { Todo as PrismaTodo } from '@prisma/client';
import { ApiError } from '../lib/errors';
import { prisma } from '../lib/prisma';

export interface TodoDto {
  id: string;
  description: string;
  createdAt: string;
  updatedAt: string;
}

function toTodoDto(todo: PrismaTodo): TodoDto {
  return {
    id: todo.id,
    description: todo.description,
    createdAt: todo.createdAt.toISOString(),
    updatedAt: todo.updatedAt.toISOString(),
  };
}

export async function listTodos(): Promise<TodoDto[]> {
  const todos = await prisma.todo.findMany({
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
  });
  return todos.map(toTodoDto);
}

export async function createTodo(description: string): Promise<TodoDto> {
  const todo = await prisma.todo.create({
    data: { description },
  });
  return toTodoDto(todo);
}

export async function getTodo(todoId: string): Promise<TodoDto> {
  const todo = await prisma.todo.findUnique({ where: { id: todoId } });
  if (!todo) {
    throw new ApiError(404, 'NOT_FOUND', 'TODO not found');
  }
  return toTodoDto(todo);
}

export async function updateTodo(todoId: string, description: string): Promise<TodoDto> {
  const existing = await prisma.todo.findUnique({ where: { id: todoId } });
  if (!existing) {
    throw new ApiError(404, 'NOT_FOUND', 'TODO not found');
  }
  const todo = await prisma.todo.update({
    where: { id: todoId },
    data: { description },
  });
  return toTodoDto(todo);
}

export async function deleteTodo(todoId: string): Promise<void> {
  const existing = await prisma.todo.findUnique({ where: { id: todoId } });
  if (!existing) {
    throw new ApiError(404, 'NOT_FOUND', 'TODO not found');
  }
  await prisma.todo.delete({ where: { id: todoId } });
}
