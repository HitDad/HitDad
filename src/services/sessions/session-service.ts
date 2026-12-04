import type {
  AddTimeSlotResponse,
  CancelSessionBody,
  CreateSessionBody,
  GenerateTeamsBody,
  GenerateTeamsResponse,
  LockVoteBody,
  LockVoteResponse,
  MessageResponse,
  SaveTeamsBody,
  SessionDetailResponse,
  SessionMutationResponse,
  SessionsListResponse,
  SessionStatus,
  TeamSuggestionsResponse,
  TimeSlotInput,
  UpdateSessionBody,
} from '@/types';

import { apiClient, API_ENDPOINTS } from '../api';

export const sessionService = {
  list: (status?: SessionStatus) =>
    apiClient.get<SessionsListResponse>(API_ENDPOINTS.sessions.list, {
      query: status ? { status } : undefined,
    }),

  getDetail: (id: string) =>
    apiClient.get<SessionDetailResponse>(API_ENDPOINTS.sessions.detail(id)),

  create: (body: CreateSessionBody) =>
    apiClient.post<SessionMutationResponse>(API_ENDPOINTS.sessions.create, body),

  update: (id: string, body: UpdateSessionBody) =>
    apiClient.put<SessionMutationResponse>(API_ENDPOINTS.sessions.update(id), body),

  cancel: (id: string, body?: CancelSessionBody) =>
    apiClient.delete<MessageResponse>(API_ENDPOINTS.sessions.cancel(id), {
      body: body ?? {},
    }),

  addTimeSlot: (id: string, body: TimeSlotInput) =>
    apiClient.post<AddTimeSlotResponse>(API_ENDPOINTS.sessions.addTimeSlot(id), body),

  lockVote: (id: string, body?: LockVoteBody) =>
    apiClient.post<LockVoteResponse>(API_ENDPOINTS.attendance.lockVote(id), body ?? {}),

  getTeamSuggestions: (id: string, useAttendedOnly?: boolean) =>
    apiClient.get<TeamSuggestionsResponse>(API_ENDPOINTS.teams.suggestions(id), {
      query: useAttendedOnly ? { useAttendedOnly: true } : undefined,
    }),

  generateTeams: (id: string, body?: GenerateTeamsBody) =>
    apiClient.post<GenerateTeamsResponse>(API_ENDPOINTS.teams.generate(id), body ?? {}),

  saveTeams: (id: string, body: SaveTeamsBody) =>
    apiClient.put<SessionMutationResponse>(API_ENDPOINTS.teams.save(id), body),

  clearTeams: (id: string) =>
    apiClient.delete<SessionMutationResponse>(API_ENDPOINTS.teams.clear(id)),
};
