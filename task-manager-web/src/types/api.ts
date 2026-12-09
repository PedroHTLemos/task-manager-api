// Formatos das respostas da API usados no front. Espelham os controllers em src/controllers.
export interface Task {
  id: string
  title: string
  description: string | null
  status: string
  assignee: { id: string; name: string; email: string } | null
  creator: { id: string; name: string; email: string }
}

export interface Workspace {
  id: string
  name: string
}
