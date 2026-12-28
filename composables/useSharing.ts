import type { Role } from "~/lib/notes/database";

export type InvitedRole = Exclude<Role, "owner">;

export interface Member {
  user_id: string;
  name: string;
  avatar_url: string | null;
  role: Role;
}

export interface SharingOverview {
  role: Role;
  members: Member[];
  links: { role: InvitedRole; token: string }[];
}

export interface Invite {
  note_id: string;
  role: InvitedRole;
  owner_name: string;
  is_member: boolean;
}

export const useSharing = () => {
  const { $api } = useNuxtApp();
  const post = <T>(path: string, body: object) =>
    $api.request<T>(path, { method: "POST", body });

  return {
    getOverview: (id: string) =>
      $api.request<SharingOverview>(`/notes/${id}/sharing`),
    turnOnLink: (id: string, role: InvitedRole) =>
      $api.request(`/notes/${id}/links/${role}`, { method: "PUT" }),
    turnOffLink: (id: string, role: InvitedRole) =>
      $api.request(`/notes/${id}/links/${role}`, { method: "DELETE" }),
    setRole: (id: string, userId: string, role: InvitedRole) =>
      $api.request(`/notes/${id}/members/${userId}`, {
        method: "PATCH",
        body: { role },
      }),
    removeMember: (id: string, userId: string) =>
      $api.request(`/notes/${id}/members/${userId}`, { method: "DELETE" }),
    getInvite: (token: string) => post<Invite>("/invites/preview", { token }),
    acceptInvite: (token: string) =>
      post<{ note_id: string }>("/invites/accept", { token }),
  };
};
