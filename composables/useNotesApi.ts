export interface Note {
  id: string;
  title: string;
  content: string;
  createdAt: string;
  updatedAt: string;
}

export const useNotesApi = () => {
  const { $api } = useNuxtApp();

  return {
    getAllNotes: () => $api.request<Note[]>("/notes"),
    createNote: (title: string, content: string) =>
      $api.request<Note>("/notes", {
        method: "POST",
        body: { title, content },
      }),
    updateNote: (id: string, title: string, content: string) =>
      $api.request<Note>(`/notes/${id}`, {
        method: "PATCH",
        body: { title, content },
      }),
    deleteNote: (id: string) =>
      $api.request<null>(`/notes/${id}`, { method: "DELETE" }),
  };
};
