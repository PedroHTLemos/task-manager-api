import type { Task } from '../types/api'

export interface DragUpdate {
  taskId: string
  status: string
}

// Decide o que fazer quando uma tarefa é solta.
// Solta na mesma coluna ou fora de uma coluna: nada. Solta em outra coluna: update com o novo status.
export function getDragUpdate(
  source: { droppableId: string },
  destination: { droppableId: string } | null | undefined,
  task: Task | undefined,
): DragUpdate | null {
  if (!destination || destination.droppableId === source.droppableId) return null
  if (!task || task.status === destination.droppableId) return null
  return { taskId: task.id, status: destination.droppableId }
}
