import type { CreateFeedbackBody, CreateFeedbackResponse } from '@/types';

import { apiClient, API_ENDPOINTS } from '../api';

export const feedbackService = {
  create: (body: CreateFeedbackBody) =>
    apiClient.post<CreateFeedbackResponse>(API_ENDPOINTS.feedback.create, body),
};
