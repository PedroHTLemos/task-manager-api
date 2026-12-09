import { describe, it, expect } from 'vitest'
import { getDragUpdate } from './dragUpdate'
import type { Task } from '../types/api'

const task = { id: 'task-1', status: 'TODO' } as Task

describe('getDragUpdate (src/utils/dragUpdate.ts)', () => {
  it('soltar na mesma coluna não gera update', () => {
    expect(getDragUpdate({ droppableId: 'TODO' }, { droppableId: 'TODO' }, task)).toBeNull()
  })

  it('soltar fora de qualquer coluna não gera update', () => {
    expect(getDragUpdate({ droppableId: 'TODO' }, null, task)).toBeNull()
    expect(getDragUpdate({ droppableId: 'TODO' }, undefined, task)).toBeNull()
  })

  it('soltar em outra coluna gera update com o novo status', () => {
    expect(getDragUpdate({ droppableId: 'TODO' }, { droppableId: 'DONE' }, task)).toEqual({
      taskId: 'task-1',
      status: 'DONE',
    })
  })

  it('sem a tarefa na lista não gera update', () => {
    expect(getDragUpdate({ droppableId: 'TODO' }, { droppableId: 'DONE' }, undefined)).toBeNull()
  })

  it('tarefa cujo status já é o da coluna de destino não gera update', () => {
    const done = { id: 'task-2', status: 'DONE' } as Task
    expect(getDragUpdate({ droppableId: 'TODO' }, { droppableId: 'DONE' }, done)).toBeNull()
  })
})
