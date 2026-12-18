import * as Sentry from '@sentry/react-native';

import type {
  AdminAdjustVoteBody,
  CastVoteBody,
  CastVoteResponse,
  MessageResponse,
  SessionVotesResponse,
  UpdateVoteBody,
  UpdateVoteResponse,
} from '@/types';

import { apiClient, ApiClientError, API_ENDPOINTS } from '../api';

type VoteAction = CastVoteBody['status'];

function submitVote<T>(action: VoteAction, request: () => Promise<T>): Promise<T> {
  return Sentry.startSpan({ name: 'vote.submit', op: 'ui.action' }, async () => {
    let outcome = 'success';
    try {
      return await request();
    } catch (error) {
      const httpStatus = error instanceof ApiClientError ? error.status : undefined;
      outcome = httpStatus !== undefined && httpStatus < 500 ? 'rejected' : 'technical_error';
      if (outcome === 'technical_error') {
        Sentry.logger.warn('Vote submission failed', {
          action,
          failure_type: httpStatus === undefined ? 'transport' : 'server',
        });
      }
      throw error;
    } finally {
      Sentry.metrics.count('hitdad.vote.submission', 1, { attributes: { action, outcome } });
    }
  });
}

export const voteService = {
  cast: (body: CastVoteBody) =>
    submitVote(body.status, () => apiClient.post<CastVoteResponse>(API_ENDPOINTS.votes.cast, body)),

  update: (voteId: string, body: UpdateVoteBody) =>
    submitVote(body.status, () =>
      apiClient.put<UpdateVoteResponse>(API_ENDPOINTS.votes.update(voteId), body),
    ),

  getBySession: (sessionId: string) =>
    apiClient.get<SessionVotesResponse>(API_ENDPOINTS.votes.bySession(sessionId)),

  adminAdjust: (body: AdminAdjustVoteBody) =>
    apiClient.post<MessageResponse>(API_ENDPOINTS.votes.adminAdjust, body),
};
