/**
 * Sales Management API Service
 * Handles all Sales/CRM API calls including AI-powered features
 */

import apiClient from "./api.service";
import { API_TIMEOUT_UPLOAD, API_BASE_URL } from "../config/api.config";
import { responseFilename } from "../utils/downloadFilename";

const BASE_URL = "/sales";

// These screens own inline recovery. Keep email data, cursors and review tokens
// out of the shared interceptor's detailed error logs and duplicate toasts.
const EMAIL_REQUEST_OPTIONS = {
  silentTimeout: true,
  suppressErrorToast: true,
};

class SalesService {
  async getWorkspaceZipImports(dealId, signal) {
    return (
      await apiClient.get(
        `${BASE_URL}/deals/${encodeURIComponent(dealId)}/workspace/zip-imports/`,
        { ...EMAIL_REQUEST_OPTIONS, signal },
      )
    ).data;
  }

  async getOpportunityAnalysis(id, signal) {
    return (
      await apiClient.get(`${BASE_URL}/deals/${id}/analysis/`, {
        ...EMAIL_REQUEST_OPTIONS,
        signal,
      })
    ).data;
  }

  async startOpportunityAnalysis(id, retry = false, signal) {
    return (
      await apiClient.post(
        `${BASE_URL}/deals/${id}/analysis/`,
        { retry },
        { ...EMAIL_REQUEST_OPTIONS, signal },
      )
    ).data;
  }

  // Internal bid kick-off meeting (KOM) of an opportunity.
  kickOffUrl(id, komId = "", action = "") {
    const base = `${BASE_URL}/deals/${encodeURIComponent(id)}/kick-off/`;
    return komId ? `${base}${encodeURIComponent(komId)}/${action ? `${action}/` : ""}` : base;
  }

  async getKickOff(id, signal) {
    return (await apiClient.get(this.kickOffUrl(id), { ...EMAIL_REQUEST_OPTIONS, signal })).data;
  }

  async startKickOff(id) {
    return (await apiClient.post(this.kickOffUrl(id), {}, EMAIL_REQUEST_OPTIONS)).data;
  }

  async updateKickOff(id, komId, changes) {
    return (await apiClient.patch(this.kickOffUrl(id, komId), changes, EMAIL_REQUEST_OPTIONS)).data;
  }

  async refreshKickOffAgenda(id, komId, rowVersion) {
    return (
      await apiClient.post(this.kickOffUrl(id, komId, "refresh-agenda"), { row_version: rowVersion },
        EMAIL_REQUEST_OPTIONS)
    ).data;
  }

  async approveKickOff(id, komId, rowVersion) {
    return (
      await apiClient.post(this.kickOffUrl(id, komId, "approve"), { row_version: rowVersion },
        { ...EMAIL_REQUEST_OPTIONS, timeout: API_TIMEOUT_UPLOAD })
    ).data;
  }

  /** Generate the KOM PowerPoint (draft: send its row_version; approved revision: no body needed). */
  async createKickOffPresentation(id, komId, rowVersion) {
    const body = rowVersion === undefined ? {} : { row_version: rowVersion };
    return (
      await apiClient.post(this.kickOffUrl(id, komId, "presentation"), body,
        { ...EMAIL_REQUEST_OPTIONS, timeout: API_TIMEOUT_UPLOAD })
    ).data;
  }

  /** The filed KOM PowerPoint as PDF pages, shown before download: a Blob. */
  async getKickOffPresentationPreview(id, komId, { signal } = {}) {
    try {
      const response = await apiClient.get(this.kickOffUrl(id, komId, "presentation-preview"), {
        ...EMAIL_REQUEST_OPTIONS,
        responseType: "blob",
        timeout: API_TIMEOUT_UPLOAD,
        signal,
      });
      return response.data;
    } catch (error) {
      if (error.response?.data instanceof Blob) {
        try {
          error.response.data = JSON.parse(await error.response.data.text());
        } catch {
          /* Keep the safe generic message for a non-JSON response. */
        }
      }
      throw error;
    }
  }

  async getOpportunityAnalysisSources(id, offset = 0, signal) {
    return (
      await apiClient.get(`${BASE_URL}/deals/${id}/analysis/sources/`, {
        ...EMAIL_REQUEST_OPTIONS,
        params: { offset },
        signal,
      })
    ).data;
  }
  getApiOrigin() {
    if (API_BASE_URL.startsWith("http")) {
      return new URL(API_BASE_URL).origin;
    }
    if (typeof window !== "undefined" && window.location?.origin) {
      return window.location.origin;
    }
    return "";
  }

  toBackendAbsoluteUrl(pathOrUrl) {
    if (!pathOrUrl) return "";
    if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;

    const origin = this.getApiOrigin();
    if (!origin) return pathOrUrl;
    if (pathOrUrl.startsWith("/")) return `${origin}${pathOrUrl}`;
    return `${origin}/${pathOrUrl}`;
  }

  // ============================================================================
  // CLIENT MANAGEMENT
  // ============================================================================

  /**
   * Get all clients with optional filtering
   * @param {Object} params - Query parameters (search, industry, tier, status, page, page_size)
   */
  async getClients(params = {}) {
    const response = await apiClient.get(`${BASE_URL}/clients/`, { params });
    return response.data;
  }

  /**
   * Get a single client by ID
   * @param {string} clientId - Client UUID
   */
  async getClient(clientId) {
    const response = await apiClient.get(`${BASE_URL}/clients/${clientId}/`);
    return response.data;
  }

  /**
   * Create a new client
   * @param {Object} clientData - Client information
   */
  async createClient(clientData) {
    const response = await apiClient.post(`${BASE_URL}/clients/`, clientData);
    return response.data;
  }

  /**
   * Update an existing client
   * @param {string} clientId - Client UUID
   * @param {Object} clientData - Updated client information
   */
  async updateClient(clientId, clientData) {
    const response = await apiClient.put(
      `${BASE_URL}/clients/${clientId}/`,
      clientData,
    );
    return response.data;
  }

  /**
   * Partially update a client
   * @param {string} clientId - Client UUID
   * @param {Object} clientData - Partial client data
   */
  async patchClient(clientId, clientData) {
    const response = await apiClient.patch(
      `${BASE_URL}/clients/${clientId}/`,
      clientData,
    );
    return response.data;
  }

  /**
   * Delete a client
   * @param {string} clientId - Client UUID
   */
  /** Letter recipients found in the client's correspondence that are not yet its contacts (read-only). */
  async getClientDetectedContacts(clientId) {
    const response = await apiClient.get(`${BASE_URL}/clients/${clientId}/detected-contacts/`);
    return response.data;
  }

  /** Business events of the client's opportunities, newest first (read-only audit trail). */
  async getClientTimeline(clientId) {
    const response = await apiClient.get(`${BASE_URL}/clients/${clientId}/timeline/`);
    return response.data;
  }

  async getClientFormOptions() {
    const response = await apiClient.get(`${BASE_URL}/clients/form-options/`);
    return response.data;
  }

  async deleteClient(clientId) {
    const response = await apiClient.delete(`${BASE_URL}/clients/${clientId}/`);
    return response.data;
  }

  /**
   * Calculate client health score (AI-powered)
   * @param {string} clientId - Client UUID
   */
  async calculateHealthScore(clientId) {
    const response = await apiClient.post(
      `${BASE_URL}/clients/${clientId}/calculate_health_score/`,
    );
    return response.data;
  }

  /**
   * Predict client churn risk (AI-powered)
   * @param {string} clientId - Client UUID
   */
  async predictChurn(clientId) {
    const response = await apiClient.get(
      `${BASE_URL}/clients/${clientId}/churn_prediction/`,
    );
    return response.data;
  }

  /**
   * Get AI insights for a client
   * @param {string} clientId - Client UUID
   */
  async getClientInsights(clientId) {
    const response = await apiClient.get(
      `${BASE_URL}/clients/${clientId}/insights/`,
    );
    return response.data;
  }

  /**
   * Get at-risk clients (high churn probability)
   */
  async getAtRiskClients() {
    const response = await apiClient.get(`${BASE_URL}/clients/at_risk/`);
    return response.data;
  }

  /**
   * Get top clients by revenue or health score
   * @param {Object} params - limit, orderBy (revenue | health_score)
   */
  async getTopClients(params = {}) {
    const response = await apiClient.get(`${BASE_URL}/clients/top_clients/`, {
      params,
    });
    return response.data;
  }

  // ============================================================================
  // CONTACT MANAGEMENT
  // ============================================================================

  /**
   * Get all contacts
   * @param {Object} params - Query parameters
   */
  async getContacts(params = {}) {
    const response = await apiClient.get(`${BASE_URL}/contacts/`, { params });
    return response.data;
  }

  /**
   * Get contacts for a specific client
   * @param {string} clientId - Client UUID
   */
  async getContactsByClient(clientId) {
    const response = await apiClient.get(`${BASE_URL}/contacts/by_client/`, {
      params: { client_id: clientId },
    });
    return response.data;
  }

  /**
   * Get a single contact by ID
   * @param {string} contactId - Contact UUID
   */
  async getContact(contactId) {
    const response = await apiClient.get(`${BASE_URL}/contacts/${contactId}/`);
    return response.data;
  }

  /**
   * Create a new contact
   * @param {Object} contactData - Contact information
   */
  async createContact(contactData) {
    const response = await apiClient.post(`${BASE_URL}/contacts/`, contactData);
    return response.data;
  }

  /**
   * Update a contact
   * @param {string} contactId - Contact UUID
   * @param {Object} contactData - Updated contact information
   */
  async updateContact(contactId, contactData) {
    const response = await apiClient.put(
      `${BASE_URL}/contacts/${contactId}/`,
      contactData,
    );
    return response.data;
  }

  /**
   * Delete a contact
   * @param {string} contactId - Contact UUID
   */
  async deleteContact(contactId) {
    const response = await apiClient.delete(
      `${BASE_URL}/contacts/${contactId}/`,
    );
    return response.data;
  }

  // ============================================================================
  // DEAL MANAGEMENT (SALES PIPELINE)
  // ============================================================================

  /**
   * Get all deals with optional filtering
   * @param {Object} params - Query parameters (search, stage, priority, page, page_size)
   */
  async getDeals(params = {}) {
    const response = await apiClient.get(`${BASE_URL}/deals/`, { params });
    return response.data;
  }

  /**
   * Get a single deal by ID
   * @param {string} dealId - Deal UUID
   */
  async getDeal(dealId) {
    const response = await apiClient.get(`${BASE_URL}/deals/${dealId}/`);
    return response.data;
  }

  async getOpportunityWorkspace(dealId) {
    const response = await apiClient.get(
      `${BASE_URL}/deals/${encodeURIComponent(dealId)}/workspace/`,
      EMAIL_REQUEST_OPTIONS,
    );
    return response.data;
  }

  async setupOpportunityWorkspace(dealId) {
    const response = await apiClient.post(
      `${BASE_URL}/deals/${encodeURIComponent(dealId)}/workspace/setup/`,
      {},
      EMAIL_REQUEST_OPTIONS,
    );
    return response.data;
  }

  async getOpportunityWorkspaceFiles(
    dealId,
    folderKey,
    cursor = null,
    storage = "sharepoint",
    subfolder = null,
  ) {
    const response = await apiClient.get(
      `${BASE_URL}/deals/${encodeURIComponent(dealId)}/workspace/folders/${encodeURIComponent(folderKey)}/files/`,
      {
        ...EMAIL_REQUEST_OPTIONS,
        params: {
          ...(cursor ? { cursor } : {}),
          ...(storage === "radai" ? { storage } : {}),
          ...(subfolder ? { subfolder } : {}),
        },

      },
    );
    return response.data;
  }

  async createOpportunityWorkspaceSubfolder(
    dealId,
    folderKey,
    name,
    parent = null,
    storage = "sharepoint",
  ) {
    const response = await apiClient.post(
      `${BASE_URL}/deals/${encodeURIComponent(dealId)}/workspace/folders/${encodeURIComponent(folderKey)}/subfolders/`,
      {
        name,
        ...(parent ? { parent } : {}),
        ...(storage === "radai" ? { storage } : {}),
      },
      EMAIL_REQUEST_OPTIONS,
    );
    return response.data;
  }

  async uploadOpportunityWorkspaceFile(
    dealId,
    folderKey,
    file,
    requestId,
    storage = "sharepoint",
    options = {},
  ) {
    const body = new FormData();
    body.append("file", file);
    body.append("upload_request_id", requestId);
    if (storage === "radai") body.append("storage", storage);
    if (options.subfolder) body.append("subfolder", options.subfolder);
    const response = await apiClient.post(
      `${BASE_URL}/deals/${encodeURIComponent(dealId)}/workspace/folders/${encodeURIComponent(folderKey)}/upload/`,
      body,
      {
        ...EMAIL_REQUEST_OPTIONS,
        timeout: API_TIMEOUT_UPLOAD,
        onUploadProgress: options.onUploadProgress,
        signal: options.signal,
      },
    );
    return response.data;
  }

  async getOpportunityWorkspaceFile(
    dealId,
    folderKey,
    fileId,
    { signal } = {},
  ) {
    const response = await apiClient.get(
      `${BASE_URL}/deals/${encodeURIComponent(dealId)}/workspace/folders/${encodeURIComponent(folderKey)}/files/${encodeURIComponent(fileId)}/`,
      { ...EMAIL_REQUEST_OPTIONS, signal },
    );
    return response.data;
  }

  async deleteOpportunityWorkspaceFile(
    dealId,
    folderKey,
    fileId,
    { signal } = {},
  ) {
    const response = await apiClient.delete(
      `${BASE_URL}/deals/${encodeURIComponent(dealId)}/workspace/folders/${encodeURIComponent(folderKey)}/files/${encodeURIComponent(fileId)}/`,
      { ...EMAIL_REQUEST_OPTIONS, signal },
    );
    return response.data;
  }

  async setProposalSupportingDocument(dealId, fileId, included, headToken) {
    const response = await apiClient.patch(
      `${BASE_URL}/deals/${encodeURIComponent(dealId)}/workspace/folders/proposal/files/${encodeURIComponent(fileId)}/`,
      { proposal_included: included, expected_token: headToken },
      EMAIL_REQUEST_OPTIONS,
    );
    return response.data;
  }

  async getOpportunityWorkspaceVersions(
    dealId,
    folderKey,
    fileId,
    cursor = null,
  ) {
    const response = await apiClient.get(
      `${BASE_URL}/deals/${encodeURIComponent(dealId)}/workspace/folders/${encodeURIComponent(folderKey)}/files/${encodeURIComponent(fileId)}/versions/`,
      { ...EMAIL_REQUEST_OPTIONS, params: cursor ? { cursor } : {} },
    );
    return response.data;
  }

  async downloadOpportunityWorkspaceFile(
    dealId,
    folderKey,
    fileId,
    { signal } = {},
  ) {
    try {
      const response = await apiClient.get(
        `${BASE_URL}/deals/${encodeURIComponent(dealId)}/workspace/folders/${encodeURIComponent(folderKey)}/files/${encodeURIComponent(fileId)}/download/`,
        {
          ...EMAIL_REQUEST_OPTIONS,
          responseType: "blob",
          timeout: API_TIMEOUT_UPLOAD,
          signal,
        },
      );
      return {
        blob: response.data,
        filename: responseFilename(response.headers?.["content-disposition"]),
      };
    } catch (error) {
      if (error.response?.data instanceof Blob) {
        try {
          error.response.data = JSON.parse(await error.response.data.text());
        } catch {
          /* Keep the safe generic message for a non-JSON response. */
        }
      }
      throw error;
    }
  }

  /**
   * Create a new deal
   * @param {Object} dealData - Deal information
   */
  async createDeal(dealData) {
    const response = await apiClient.post(`${BASE_URL}/deals/`, dealData);
    return response.data;
  }

  /**
   * Update a deal
   * @param {string} dealId - Deal UUID
   * @param {Object} dealData - Updated deal information
   */
  async updateDeal(dealId, dealData) {
    const response = await apiClient.put(
      `${BASE_URL}/deals/${dealId}/`,
      dealData,
    );
    return response.data;
  }

  /**
   * Partially update a deal
   * @param {string} dealId - Deal UUID
   * @param {Object} dealData - Partial deal data
   */
  async patchDeal(dealId, dealData) {
    const response = await apiClient.patch(
      `${BASE_URL}/deals/${dealId}/`,
      dealData,
    );
    return response.data;
  }

  /**
   * Delete a deal
   * @param {string} dealId - Deal UUID
   */
  async deleteDeal(dealId) {
    const response = await apiClient.delete(`${BASE_URL}/deals/${dealId}/`);
    return response.data;
  }

  /**
   * Calculate win probability for a deal (AI-powered)
   * @param {string} dealId - Deal UUID
   */
  async calculateWinProbability(dealId) {
    const response = await apiClient.post(
      `${BASE_URL}/deals/${dealId}/calculate_win_probability/`,
    );
    return response.data;
  }

  /**
   * Score a lead (AI-powered lead scoring)
   * @param {string} dealId - Deal UUID
   */
  async scoreLead(dealId) {
    const response = await apiClient.post(
      `${BASE_URL}/deals/${dealId}/score_lead/`,
    );
    return response.data;
  }

  /**
   * Get next best action recommendation (AI-powered)
   * @param {string} dealId - Deal UUID
   */
  async getNextAction(dealId) {
    const response = await apiClient.get(
      `${BASE_URL}/deals/${dealId}/next_action/`,
    );
    return response.data;
  }

  /**
   * Get pipeline summary statistics
   */
  async getPipelineSummary() {
    const [dealResponse, dashboardResponse] = await Promise.all([
      apiClient.get(`${BASE_URL}/deals/`, { params: { page_size: 500 } }),
      apiClient.get(`${BASE_URL}/dashboard/summary/`),
    ]);
    const deals = Array.isArray(dealResponse.data)
      ? dealResponse.data
      : (dealResponse.data?.results ?? []);
    const dashboard = dashboardResponse.data?.dashboard ?? {};
    const stageKeys = [
      "lead",
      "qualified",
      "proposal",
      "negotiation",
      "award_pending",
      "awarded",
      "converted",
    ];
    const byStage = stageKeys.map((stage) => {
      const rows = deals.filter((deal) => deal.stage === stage);
      return {
        stage,
        stage_label: rows[0]?.stage_display ?? stage.replaceAll("_", " "),
        deal_count: rows.length,
        total_value: rows.reduce(
          (sum, deal) => sum + Number(deal.estimated_value || 0),
          0,
        ),
      };
    });
    return {
      total_deals: deals.length,
      total_pipeline_value: Number(dashboard.pipeline_value || 0),
      won_value: Number(dashboard.won_value_mtd || 0),
      win_rate: Number(dashboard.win_rate || 0),
      avg_deal_days: Number(dashboard.avg_sales_cycle_days || 0),
      currency: deals[0]?.currency ?? "AED",
      currency_locale: "en-AE",
      by_stage: byStage,
      deals: deals.map((deal) => ({
        ...deal,
        title: deal.deal_name,
        value: deal.estimated_value,
        win_probability: deal.ai_win_probability ?? deal.probability,
      })),
    };
  }

  /**
   * Move deal to a new stage
   * @param {string} dealId - Deal UUID
   * @param {string} newStage - New stage key (lead, qualified, proposal, negotiation, closed_won, closed_lost)
   */
  async moveDealStage(dealId, newStage) {
    const response = await apiClient.post(`${BASE_URL}/deals/move_stage/`, {
      deal_id: dealId,
      stage: newStage,
    });
    return response.data;
  }

  // ============================================================================
  // QUOTE MANAGEMENT
  // ============================================================================

  /**
   * Get all quotes
   * @param {Object} params - Query parameters
   */
  async getQuotes(params = {}) {
    const response = await apiClient.get(`${BASE_URL}/quotes/`, { params });
    return response.data;
  }

  /**
   * Get a single quote by ID
   * @param {string} quoteId - Quote UUID
   */
  async getQuote(quoteId) {
    const response = await apiClient.get(`${BASE_URL}/quotes/${quoteId}/`);
    return response.data;
  }

  /**
   * Create a new quote
   * @param {Object} quoteData - Quote information
   */
  async createQuote(quoteData) {
    const response = await apiClient.post(`${BASE_URL}/quotes/`, quoteData);
    return response.data;
  }

  /**
   * Update a quote
   * @param {string} quoteId - Quote UUID
   * @param {Object} quoteData - Updated quote information
   */
  async updateQuote(quoteId, quoteData) {
    const response = await apiClient.put(
      `${BASE_URL}/quotes/${quoteId}/`,
      quoteData,
    );
    return response.data;
  }

  async patchQuote(quoteId, quoteData) {
    const response = await apiClient.patch(
      `${BASE_URL}/quotes/${quoteId}/`,
      quoteData,
    );
    return response.data;
  }

  /**
   * Delete a quote
   * @param {string} quoteId - Quote UUID
   */
  async deleteQuote(quoteId) {
    const response = await apiClient.delete(`${BASE_URL}/quotes/${quoteId}/`);
    return response.data;
  }

  /**
   * Send quote to client
   * @param {string} quoteId - Quote UUID
   */
  async sendQuote(quoteId) {
    const response = await apiClient.post(
      `${BASE_URL}/quotes/${quoteId}/send_to_client/`,
    );
    return response.data;
  }

  /**
   * Mark quote as viewed by client
   * @param {string} quoteId - Quote UUID
   */
  async markQuoteViewed(quoteId) {
    const response = await apiClient.post(
      `${BASE_URL}/quotes/${quoteId}/mark_viewed/`,
    );
    return response.data;
  }

  // ============================================================================
  // SALES ACTIVITY TRACKING
  // ============================================================================

  /**
   * Get all sales activities
   * @param {Object} params - Query parameters
   */
  async getActivities(params = {}) {
    const response = await apiClient.get(`${BASE_URL}/activities/`, { params });
    return response.data;
  }

  /**
   * Get my activities (current user's activities)
   */
  async getMyActivities() {
    const response = await apiClient.get(
      `${BASE_URL}/activities/my_activities/`,
    );
    return response.data;
  }

  /**
   * Get upcoming activities
   * @param {number} days - Number of days to look ahead (default: 7)
   */
  async getUpcomingActivities(days = 7) {
    const response = await apiClient.get(`${BASE_URL}/activities/upcoming/`, {
      params: { days },
    });
    return response.data;
  }

  /**
   * Get a single activity by ID
   * @param {string} activityId - Activity UUID
   */
  async getActivity(activityId) {
    const response = await apiClient.get(
      `${BASE_URL}/activities/${activityId}/`,
    );
    return response.data;
  }

  /**
   * Create a new activity
   * @param {Object} activityData - Activity information
   */
  async createActivity(activityData) {
    const response = await apiClient.post(
      `${BASE_URL}/activities/`,
      activityData,
    );
    return response.data;
  }

  /**
   * Update an activity
   * @param {string} activityId - Activity UUID
   * @param {Object} activityData - Updated activity information
   */
  async updateActivity(activityId, activityData) {
    const response = await apiClient.put(
      `${BASE_URL}/activities/${activityId}/`,
      activityData,
    );
    return response.data;
  }

  /**
   * Delete an activity
   * @param {string} activityId - Activity UUID
   */
  async deleteActivity(activityId) {
    const response = await apiClient.delete(
      `${BASE_URL}/activities/${activityId}/`,
    );
    return response.data;
  }

  // ============================================================================
  // SALES FORECASTING (AI-POWERED)
  // ============================================================================

  /**
   * Get all forecasts
   * @param {Object} params - Query parameters
   */
  async getForecasts(params = {}) {
    const response = await apiClient.get(`${BASE_URL}/forecasts/`, { params });
    return response.data;
  }

  /**
   * Get a single forecast by ID
   * @param {string} forecastId - Forecast UUID
   */
  async getForecast(forecastId) {
    const response = await apiClient.get(
      `${BASE_URL}/forecasts/${forecastId}/`,
    );
    return response.data;
  }

  async patchForecast(forecastId, payload) {
    return (
      await apiClient.patch(`${BASE_URL}/forecasts/${forecastId}/`, payload)
    ).data;
  }

  async approveForecast(forecastId) {
    return (
      await apiClient.post(`${BASE_URL}/forecasts/${forecastId}/approve/`)
    ).data;
  }

  /**
   * Generate new forecast (AI-powered)
   * @param {Object} forecastParams - { period_start, period_end, include_pipeline }
   */
  async generateForecast(forecastParams) {
    const response = await apiClient.post(
      `${BASE_URL}/forecasts/generate_forecast/`,
      forecastParams,
    );
    return response.data;
  }

  /**
   * Update actual revenue for a forecast
   * @param {string} forecastId - Forecast UUID
   * @param {number} actualRevenue - Actual revenue achieved
   */
  async updateForecastActual(forecastId, actualRevenue) {
    const response = await apiClient.post(
      `${BASE_URL}/forecasts/${forecastId}/update_actual/`,
      {
        actual_revenue: actualRevenue,
      },
    );
    return response.data;
  }

  // ============================================================================
  // DASHBOARD & AI INSIGHTS
  // ============================================================================

  /**
   * Get comprehensive sales dashboard summary
   */
  async getDashboardSummary() {
    const response = await apiClient.get(`${BASE_URL}/dashboard/summary/`);
    return response.data;
  }

  /**
   * Get real-time AI insights and recommendations
   */
  async getAIInsights() {
    const response = await apiClient.get(`${BASE_URL}/dashboard/ai_insights/`);
    return response.data;
  }

  async submitQualification(dealId, payload = {}) {
    return (
      await apiClient.post(
        `${BASE_URL}/deals/${dealId}/submit-qualification/`,
        payload,
      )
    ).data;
  }

  async recordBidDecision(dealId, decision, reason = "", expectedDecision) {
    return (
      await apiClient.post(`${BASE_URL}/deals/${dealId}/bid-decision/`, {
        decision,
        reason,
        expected_decision: expectedDecision,
      })
    ).data;
  }

  async recordCeoDecision(dealId, decision, reason = "") {
    return (
      await apiClient.post(`${BASE_URL}/deals/${dealId}/ceo-decision/`, {
        decision,
        reason,
      })
    ).data;
  }

  async draftBidDecisionJustification(dealId, payload, { signal } = {}) {
    return (
      await apiClient.post(
        `${BASE_URL}/deals/${encodeURIComponent(dealId)}/bid-decision-justification/`,
        payload,
        { ...EMAIL_REQUEST_OPTIONS, signal },
      )
    ).data;
  }

  async closeOpportunity(dealId, outcome, reason) {
    return (
      await apiClient.post(`${BASE_URL}/deals/${dealId}/close/`, {
        outcome,
        reason,
      })
    ).data;
  }

  async enterNegotiation(dealId, reason = "") {
    return (
      await apiClient.post(`${BASE_URL}/deals/${dealId}/enter-negotiation/`, {
        reason,
      })
    ).data;
  }

  async submitAward(dealId, payload) {
    return (
      await apiClient.post(`${BASE_URL}/deals/${dealId}/submit-award/`, payload)
    ).data;
  }

  async approveAward(dealId, reason = "") {
    return (
      await apiClient.post(`${BASE_URL}/deals/${dealId}/approve-award/`, {
        reason,
      })
    ).data;
  }

  async rejectAward(dealId, reason) {
    return (
      await apiClient.post(`${BASE_URL}/deals/${dealId}/reject-award/`, {
        reason,
      })
    ).data;
  }

  async convertToProject(dealId, payload) {
    return (
      await apiClient.post(
        `${BASE_URL}/deals/${dealId}/convert-to-project/`,
        payload,
      )
    ).data;
  }

  // Opportunities from the proposal stage onward that have no project yet (Create Project → Start from opportunity).
  async getProjectCandidates(search = "", options = {}) {
    return (
      await apiClient.get(`${BASE_URL}/deals/project-candidates/`, {
        params: search ? { search } : {},
        signal: options.signal,
      })
    ).data;
  }

  // ============================================================================
  // SALES LETTERS
  // ============================================================================

  async prepareLetter(dealId, letterType, customData = {}) {
    return (
      await apiClient.post(`${BASE_URL}/deals/${dealId}/prepare-letter/`, {
        letter_type: letterType,
        custom_data: customData,
      })
    ).data;
  }

  async getLetterPreparationContext(dealId, signal) {
    return (await apiClient.get(`${BASE_URL}/deals/${dealId}/letter-preparation-context/`, {
      ...EMAIL_REQUEST_OPTIONS,
      signal,
    })).data;
  }

  async getLetters(dealId) {
    return (await apiClient.get(`${BASE_URL}/deals/${dealId}/letters/`)).data;
  }

  async sendLetter(dealId, letterId, recipient) {
    return (
      await apiClient.post(
        `${BASE_URL}/deals/${dealId}/letters/${letterId}/send/`,
        {
          recipient,
        },
      )
    ).data;
  }

  async downloadLetterPdf(dealId, letterId) {
    const response = await apiClient.get(
      `${BASE_URL}/deals/${dealId}/letters/${letterId}/pdf/`,
      { responseType: "blob" },
    );
    return {
      blob: response.data,
      filename: responseFilename(response.headers?.["content-disposition"]),
    };
  }

  async downloadLetterDocx(dealId, letterId) {
    const response = await apiClient.get(
      `${BASE_URL}/deals/${dealId}/letters/${letterId}/docx/`,
      { responseType: "blob" },
    );
    return {
      blob: response.data,
      filename: responseFilename(response.headers?.["content-disposition"]),
    };
  }

  // ============================================================================
  // E2E VERIFICATION HELPER — run from DevTools console after generating an
  // EOI letter. Captures request URL, status, headers and validates the
  // preview contract: HTTP 200 + Content-Type application/pdf.
  //
  //   const r = await salesService.verifyLetterPreviewE2E(letter);
  //   console.log(r.ok ? 'RESOLVED: YES' : 'RESOLVED: NO', r);
  //
  // `letter` is the object returned by prepareLetter()/regenerateLetterPdf()
  // (must carry pdf_preview_url). Returns { ok, url, status, contentType,
  //   contentLength, error, backendBody }.
  // ============================================================================
  async verifyLetterPreviewE2E(letter, cacheBuster = Date.now()) {
    const returned = letter?.pdf_preview_url || "";
    const url = this.buildLetterPreviewUrl(letter, cacheBuster);
    const report = {
      ok: false,
      backendPreviewUrl: returned,
      url,
      status: null,
      contentType: null,
      contentLength: null,
      backendBody: null,
      error: null,
    };
    if (!url) {
      report.error =
        "Missing pdf_preview_url from backend — iframe stays hidden by design.";
      return report;
    }
    let response;
    try {
      response = await apiClient.get(url, {
        responseType: "blob",
        validateStatus: () => true,
      });
    } catch (e) {
      report.error = `Network error fetching preview: ${e.message}`;
      return report;
    }
    report.status = response.status;
    report.contentType = response.headers?.["content-type"] || null;
    report.contentLength = response.headers?.["content-length"] || null;
    const blob = response.data || null;
    if (response.status !== 200) {
      // Capture backend validation body for 400 diagnosis.
      try {
        report.backendBody = blob
          ? await blob.text().then((t) => t.slice(0, 2000))
          : null;
      } catch (_) {
        /* non-text body */
      }
      report.error = `Preview returned ${response.status} (expected 200).`;
      return report;
    }
    if (!String(report.contentType || "").includes("application/pdf")) {
      report.error = `Wrong Content-Type: ${report.contentType} (expected application/pdf).`;
      return report;
    }
    const header = blob
      ? await blob
          .slice(0, 5)
          .text()
          .catch(() => "")
      : "";
    if (!String(header).startsWith("%PDF")) {
      report.error = "Body is not a PDF (%PDF magic missing).";
      return report;
    }
    report.ok = true;
    return report;
  }

  /**
   * Backend preview endpoint URL, from the backend-returned `pdf_preview_url`
   * (never a React route). It carries no credential: access tokens must not
   * appear in URLs. `cacheBuster` changes after regeneration.
   */
  buildLetterPreviewUrl(letter, cacheBuster = 0) {
    const returned = letter?.pdf_preview_url || "";
    if (!returned) return "";
    const url = new URL(this.toBackendAbsoluteUrl(returned));
    url.searchParams.set("v", String(cacheBuster || Date.now()));
    return url.toString();
  }

  /**
   * Fetch the letter preview PDF with the normal Authorization header and
   * return a same-origin object URL for the iframe. The caller revokes it.
   */
  async fetchLetterPreviewObjectUrl(letter, cacheBuster = 0, signal) {
    const url = this.buildLetterPreviewUrl(letter, cacheBuster);
    if (!url) return "";
    const response = await apiClient.get(url, { responseType: "blob", signal });
    const contentType = String(response.headers?.["content-type"] || "")
      .split(";")[0].trim().toLowerCase();
    if (contentType !== "application/pdf") {
      throw new Error(`Preview returned ${contentType || "no Content-Type"} instead of application/pdf.`);
    }
    const blob = new Blob([response.data], { type: "application/pdf" });
    return URL.createObjectURL(blob);
  }

  async regenerateLetterPdf(dealId, letterId, payload = {}) {
    return (
      await apiClient.post(
        `${BASE_URL}/deals/${dealId}/letters/${letterId}/regenerate-pdf/`,
        payload,
      )
    ).data;
  }

  async updateLetter(dealId, letterId, data) {
    return (
      await apiClient.patch(
        `${BASE_URL}/deals/${dealId}/letters/${letterId}/`,
        data,
      )
    ).data;
  }

  async getOpportunityAudit(dealId) {
    return (await apiClient.get(`${BASE_URL}/deals/${dealId}/audit-events/`))
      .data;
  }

  async getFrameworks(params = {}) {
    return (await apiClient.get(`${BASE_URL}/frameworks/`, { params })).data;
  }

  async getFramework(frameworkId) {
    return (await apiClient.get(`${BASE_URL}/frameworks/${frameworkId}/`)).data;
  }

  async patchFramework(frameworkId, payload) {
    return (
      await apiClient.patch(`${BASE_URL}/frameworks/${frameworkId}/`, payload)
    ).data;
  }

  async createFramework(payload) {
    return (await apiClient.post(`${BASE_URL}/frameworks/`, payload)).data;
  }

  async activateFramework(frameworkId) {
    return (
      await apiClient.post(`${BASE_URL}/frameworks/${frameworkId}/activate/`)
    ).data;
  }

  async approveProposal(proposalId, comment = "") {
    return (
      await apiClient.post(`${BASE_URL}/quotes/${proposalId}/approve/`, {
        comment,
      })
    ).data;
  }

  async getProposalReview(proposalId, params = {}, signal) {
    return (
      await apiClient.get(
        `${BASE_URL}/quotes/${encodeURIComponent(proposalId)}/review/`,
        { ...EMAIL_REQUEST_OPTIONS, params, signal },
      )
    ).data;
  }

  async bindProposalReviewDocument(proposalId, payload) {
    return (
      await apiClient.post(
        `${BASE_URL}/quotes/${encodeURIComponent(proposalId)}/review/documents/`,
        payload,
        { ...EMAIL_REQUEST_OPTIONS, timeout: API_TIMEOUT_UPLOAD },
      )
    ).data;
  }

  async getProposalReviewPdf(proposalId, documentId, download = false, signal) {
    try {
      const response = await apiClient.get(
        `${BASE_URL}/quotes/${encodeURIComponent(proposalId)}/review/documents/${encodeURIComponent(documentId)}/${download ? "download" : "content"}/`,
        {
          ...EMAIL_REQUEST_OPTIONS,
          timeout: API_TIMEOUT_UPLOAD,
          responseType: "blob",
          signal,
        },
      );
      return {
        blob: response.data,
        filename: responseFilename(response.headers?.["content-disposition"]),
      };
    } catch (error) {
      if (error.response?.data instanceof Blob) {
        try {
          error.response.data = JSON.parse(await error.response.data.text());
        } catch {
          /* Do not expose HTML/provider errors. */
        }
      }
      throw error;
    }
  }

  async addProposalReviewComment(proposalId, documentId, payload) {
    return (
      await apiClient.post(
        `${BASE_URL}/quotes/${encodeURIComponent(proposalId)}/review/documents/${encodeURIComponent(documentId)}/comments/`,
        payload,
        EMAIL_REQUEST_OPTIONS,
      )
    ).data;
  }

  async resolveProposalReviewComment(
    proposalId,
    documentId,
    commentId,
    payload,
  ) {
    return (
      await apiClient.post(
        `${BASE_URL}/quotes/${encodeURIComponent(proposalId)}/review/documents/${encodeURIComponent(documentId)}/comments/${encodeURIComponent(commentId)}/resolve/`,
        payload,
        EMAIL_REQUEST_OPTIONS,
      )
    ).data;
  }

  async submitProposalReview(proposalId, documentId, payload) {
    return (
      await apiClient.post(
        `${BASE_URL}/quotes/${encodeURIComponent(proposalId)}/review/documents/${encodeURIComponent(documentId)}/submit/`,
        payload,
        EMAIL_REQUEST_OPTIONS,
      )
    ).data;
  }

  async submitProposal(proposalId, payload) {
    return (
      await apiClient.post(
        `${BASE_URL}/quotes/${proposalId}/send_to_client/`,
        payload,
      )
    ).data;
  }

  async getProjectHandovers(params = {}) {
    return (await apiClient.get(`${BASE_URL}/project-handovers/`, { params }))
      .data;
  }

  async getProjectHandover(handoverId) {
    return (await apiClient.get(`${BASE_URL}/project-handovers/${handoverId}/`))
      .data;
  }

  async updateProjectHandover(handoverId, payload) {
    return (
      await apiClient.patch(
        `${BASE_URL}/project-handovers/${handoverId}/`,
        payload,
      )
    ).data;
  }

  async submitProjectHandover(handoverId) {
    return (
      await apiClient.post(
        `${BASE_URL}/project-handovers/${handoverId}/submit-for-acceptance/`,
      )
    ).data;
  }

  async acceptProjectHandover(handoverId, comment = "") {
    return (
      await apiClient.post(
        `${BASE_URL}/project-handovers/${handoverId}/accept/`,
        { comment },
      )
    ).data;
  }

  async returnProjectHandover(handoverId, reason) {
    return (
      await apiClient.post(
        `${BASE_URL}/project-handovers/${handoverId}/return_for_correction/`,
        { reason },
      )
    ).data;
  }

  async getMailboxConnections(params = {}) {
    return (
      await apiClient.get(`${BASE_URL}/mailbox-connections/`, {
        ...EMAIL_REQUEST_OPTIONS,
        params,
      })
    ).data;
  }

  async getMailboxMessages(connectionId, params = {}) {
    return (
      await apiClient.get(
        `${BASE_URL}/mailbox-connections/${encodeURIComponent(connectionId)}/messages/`,
        { ...EMAIL_REQUEST_OPTIONS, params },
      )
    ).data;
  }

  async getMailboxMessage(connectionId, messageId) {
    return (
      await apiClient.get(
        `${BASE_URL}/mailbox-connections/${encodeURIComponent(connectionId)}/message/`,
        { ...EMAIL_REQUEST_OPTIONS, params: { message_id: messageId } },
      )
    ).data;
  }

  async getRegistrationOptions() {
    const response = await apiClient.get(
      `${BASE_URL}/deals/registration-options/`,
    );
    return response.data;
  }

  // Possible duplicates for the Register Opportunity dialog ({ client, client_reference, deal_name }).
  /** Confirm or correct the client request type (also EOI -> RFT on the same VF). */
  async changeRequestType(dealId, { opportunityType, technicalRequired, reason = "" }) {
    const body = { opportunity_type: opportunityType, reason };
    if (typeof technicalRequired === "boolean") body.technical_required = technicalRequired;
    return (await apiClient.post(`${BASE_URL}/deals/${dealId}/request-type/`, body)).data;
  }

  async getPossibleDuplicates(params, config = {}) {
    const response = await apiClient.get(
      `${BASE_URL}/deals/possible-duplicates/`,
      { ...config, params },
    );
    return response.data;
  }

  async exportDeals(ids) {
    const response = await apiClient.post(
      `${BASE_URL}/deals/export/`,
      { ids: ids.join(",") },
      { responseType: "blob" },
    );
    return response.data;
  }

  async getPreparationOpportunities(params = {}, { signal } = {}) {
    return (
      await apiClient.get(`${BASE_URL}/quotes/preparation-opportunities/`, {
        ...EMAIL_REQUEST_OPTIONS,
        params,
        signal,
      })
    ).data;
  }

  async draftProposalField(
    { opportunityId, quoteId },
    payload,
    { signal } = {},
  ) {
    const path = quoteId
      ? `quotes/${encodeURIComponent(quoteId)}/draft-field`
      : `deals/${encodeURIComponent(opportunityId)}/proposal-draft-field`;
    return (
      await apiClient.post(`${BASE_URL}/${path}/`, payload, {
        ...EMAIL_REQUEST_OPTIONS,
        signal,
      })
    ).data;
  }

  async getProposalSourceRegistry(dealId, params = {}, { signal } = {}) {
    return (await apiClient.get(
      `${BASE_URL}/deals/${encodeURIComponent(dealId)}/analysis/registry/`,
      { ...EMAIL_REQUEST_OPTIONS, params, signal },
    )).data;
  }

  async getProposalSourceSelection(dealId, { signal } = {}) {
    return (await apiClient.get(
      `${BASE_URL}/deals/${encodeURIComponent(dealId)}/analysis/source-selection/`,
      { ...EMAIL_REQUEST_OPTIONS, signal },
    )).data;
  }

  async saveProposalSourceSelection(dealId, sourceKeys) {
    return (await apiClient.put(
      `${BASE_URL}/deals/${encodeURIComponent(dealId)}/analysis/source-selection/`,
      { source_keys: sourceKeys },
      EMAIL_REQUEST_OPTIONS,
    )).data;
  }

  async getTechnicalProposalWorkspace(quoteId, { signal } = {}) {
    return (await apiClient.get(
      `${BASE_URL}/quotes/${encodeURIComponent(quoteId)}/workspace/`,
      { ...EMAIL_REQUEST_OPTIONS, signal },
    )).data;
  }

  /** `options.author`: "deterministic" drafts without AI (approved company text and quoted tender clauses).
   *  `options.retryIncomplete`: re-draft only the sections the AI provider left incomplete for lack of
   *  credit; the other sections keep their text and approvals. */
  async generateTechnicalProposalWorkspace(quoteId, options = {}) {
    return (await apiClient.post(
      `${BASE_URL}/quotes/${encodeURIComponent(quoteId)}/workspace/generate/`,
      {
        ...(options.author ? { author: options.author } : {}),
        // The reviewed Technical Bid Structure from "Correct the RFT structure".
        ...(options.rft_correction ? { rft_correction: options.rft_correction } : {}),
        ...(options.retryIncomplete ? { retry_incomplete: true } : {}),
      },
      EMAIL_REQUEST_OPTIONS,
    )).data;
  }

  /** The latest tender analysis (classification with confidence, work type options). */
  async getTenderAnalysis(quoteId, { signal } = {}) {
    return (await apiClient.get(
      `${BASE_URL}/quotes/${encodeURIComponent(quoteId)}/workspace/tender-analysis/`,
      { ...EMAIL_REQUEST_OPTIONS, signal },
    )).data;
  }

  /** A person confirms the tender's type of work (one to three work types); the next generation follows it. */
  async confirmTenderWorkType(quoteId, workTypes) {
    return (await apiClient.post(
      `${BASE_URL}/quotes/${encodeURIComponent(quoteId)}/workspace/tender-analysis/work-type/`,
      { work_types: workTypes },
      EMAIL_REQUEST_OPTIONS,
    )).data;
  }

  async getStandardProposalPlan(quoteId, { signal } = {}) {
    return (await apiClient.get(
      `${BASE_URL}/quotes/${encodeURIComponent(quoteId)}/workspace/plan/`,
      { ...EMAIL_REQUEST_OPTIONS, signal },
    )).data;
  }

  async getStandardProposalJob(quoteId, jobId = "latest", { signal } = {}) {
    return (await apiClient.get(
      `${BASE_URL}/quotes/${encodeURIComponent(quoteId)}/workspace/jobs/${encodeURIComponent(jobId)}/`,
      { ...EMAIL_REQUEST_OPTIONS, signal },
    )).data;
  }

  async saveTechnicalProposalWorkspace(quoteId, payload) {
    return (await apiClient.patch(
      `${BASE_URL}/quotes/${encodeURIComponent(quoteId)}/workspace/`,
      payload,
      EMAIL_REQUEST_OPTIONS,
    )).data;
  }

  async reviewTechnicalProposalWorkspace(quoteId, payload) {
    return (await apiClient.post(
      `${BASE_URL}/quotes/${encodeURIComponent(quoteId)}/workspace/review/`,
      payload,
      EMAIL_REQUEST_OPTIONS,
    )).data;
  }

  async getProposalEvidence(quoteId, sectionKey) {
    return (await apiClient.get(
      `${BASE_URL}/quotes/${encodeURIComponent(quoteId)}/workspace/evidence/${encodeURIComponent(sectionKey)}/`,
      EMAIL_REQUEST_OPTIONS,
    )).data;
  }

  async uploadProposalEvidence(quoteId, sectionKey, file, requestId, options = {}) {
    const body = new FormData();
    body.append("file", file);
    body.append("upload_request_id", requestId);
    return (await apiClient.post(
      `${BASE_URL}/quotes/${encodeURIComponent(quoteId)}/workspace/evidence/${encodeURIComponent(sectionKey)}/`,
      body,
      { ...EMAIL_REQUEST_OPTIONS, timeout: API_TIMEOUT_UPLOAD, onUploadProgress: options.onUploadProgress },
    )).data;
  }

  async removeProposalEvidence(quoteId, sectionKey, fileId) {
    return (await apiClient.delete(
      `${BASE_URL}/quotes/${encodeURIComponent(quoteId)}/workspace/evidence/${encodeURIComponent(sectionKey)}/${encodeURIComponent(fileId)}/`,
      EMAIL_REQUEST_OPTIONS,
    )).data;
  }

  // Company Evidence Library (DEC-TP-003): company documents approved once, reused by every proposal.
  async getCompanyEvidence(includeRetired = false) {
    return (await apiClient.get(`${BASE_URL}/company-evidence/`, {
      ...EMAIL_REQUEST_OPTIONS,
      params: includeRetired ? { include_retired: 1 } : {},
    })).data;
  }

  async uploadCompanyEvidence(fields, file, options = {}) {
    const body = new FormData();
    body.append("file", file);
    Object.entries(fields).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== "") body.append(key, value);
    });
    return (await apiClient.post(`${BASE_URL}/company-evidence/`, body, {
      ...EMAIL_REQUEST_OPTIONS,
      timeout: API_TIMEOUT_UPLOAD,
      onUploadProgress: options.onUploadProgress,
    })).data;
  }

  async updateCompanyEvidence(id, fields) {
    return (await apiClient.patch(
      `${BASE_URL}/company-evidence/${encodeURIComponent(id)}/`, fields, EMAIL_REQUEST_OPTIONS,
    )).data;
  }

  async approveCompanyEvidence(id) {
    return (await apiClient.post(
      `${BASE_URL}/company-evidence/${encodeURIComponent(id)}/approve/`, {}, EMAIL_REQUEST_OPTIONS,
    )).data;
  }

  async retireCompanyEvidence(id, reason) {
    return (await apiClient.post(
      `${BASE_URL}/company-evidence/${encodeURIComponent(id)}/retire/`, { reason }, EMAIL_REQUEST_OPTIONS,
    )).data;
  }

  async deleteCompanyEvidence(id) {
    await apiClient.delete(`${BASE_URL}/company-evidence/${encodeURIComponent(id)}/`, EMAIL_REQUEST_OPTIONS);
  }

  async downloadCompanyEvidence(id) {
    const response = await apiClient.get(`${BASE_URL}/company-evidence/${encodeURIComponent(id)}/download/`, {
      ...EMAIL_REQUEST_OPTIONS,
      responseType: "blob",
      timeout: API_TIMEOUT_UPLOAD,
    });
    return { blob: response.data, filename: responseFilename(response.headers?.["content-disposition"]) };
  }

  // Capability Register: approved statements of what Rejlers delivers, and how.
  async getCompanyCapabilities(includeRetired = false) {
    return (await apiClient.get(`${BASE_URL}/company-capabilities/`, {
      ...EMAIL_REQUEST_OPTIONS,
      params: includeRetired ? { include_retired: 1 } : {},
    })).data;
  }

  async createCompanyCapability(fields) {
    return (await apiClient.post(`${BASE_URL}/company-capabilities/`, fields, EMAIL_REQUEST_OPTIONS)).data;
  }

  async updateCompanyCapability(id, fields) {
    return (await apiClient.patch(
      `${BASE_URL}/company-capabilities/${encodeURIComponent(id)}/`, fields, EMAIL_REQUEST_OPTIONS,
    )).data;
  }

  async approveCompanyCapability(id) {
    return (await apiClient.post(
      `${BASE_URL}/company-capabilities/${encodeURIComponent(id)}/approve/`, {}, EMAIL_REQUEST_OPTIONS,
    )).data;
  }

  async retireCompanyCapability(id, reason) {
    return (await apiClient.post(
      `${BASE_URL}/company-capabilities/${encodeURIComponent(id)}/retire/`, { reason }, EMAIL_REQUEST_OPTIONS,
    )).data;
  }

  async deleteCompanyCapability(id) {
    await apiClient.delete(`${BASE_URL}/company-capabilities/${encodeURIComponent(id)}/`, EMAIL_REQUEST_OPTIONS);
  }

  // Approved commercial criteria (confidential limits), behind their own service.
  async getCommercialCriteria(includeRetired = false) {
    return (await apiClient.get(`${BASE_URL}/commercial-criteria/`, {
      ...EMAIL_REQUEST_OPTIONS,
      params: includeRetired ? { include_retired: 1 } : {},
    })).data;
  }

  async createCommercialCriterion(fields) {
    return (await apiClient.post(`${BASE_URL}/commercial-criteria/`, fields, EMAIL_REQUEST_OPTIONS)).data;
  }

  async updateCommercialCriterion(id, fields) {
    return (await apiClient.patch(
      `${BASE_URL}/commercial-criteria/${encodeURIComponent(id)}/`, fields, EMAIL_REQUEST_OPTIONS,
    )).data;
  }

  async approveCommercialCriterion(id) {
    return (await apiClient.post(
      `${BASE_URL}/commercial-criteria/${encodeURIComponent(id)}/approve/`, {}, EMAIL_REQUEST_OPTIONS,
    )).data;
  }

  async retireCommercialCriterion(id, reason) {
    return (await apiClient.post(
      `${BASE_URL}/commercial-criteria/${encodeURIComponent(id)}/retire/`, { reason }, EMAIL_REQUEST_OPTIONS,
    )).data;
  }

  async deleteCommercialCriterion(id) {
    await apiClient.delete(`${BASE_URL}/commercial-criteria/${encodeURIComponent(id)}/`, EMAIL_REQUEST_OPTIONS);
  }

  // File the section's evidence in its Technical Proposal folder and refresh the document analysis.
  async includeProposalEvidence(quoteId, sectionKey, requestId) {
    return (await apiClient.post(
      `${BASE_URL}/quotes/${encodeURIComponent(quoteId)}/workspace/evidence-include/${encodeURIComponent(sectionKey)}/`,
      { request_id: requestId },
      EMAIL_REQUEST_OPTIONS,
    )).data;
  }

  async saveTechnicalProposalSectionContent(quoteId, sectionKey, payload) {
    return (await apiClient.post(
      `${BASE_URL}/quotes/${encodeURIComponent(quoteId)}/workspace/sections/${encodeURIComponent(sectionKey)}/content/`,
      payload,
      EMAIL_REQUEST_OPTIONS,
    )).data;
  }

  /** Open "[Insert …]" fields of a submission-order proposal, with company-data suggestions. */
  async getTechnicalProposalFields(quoteId) {
    return (await apiClient.get(
      `${BASE_URL}/quotes/${encodeURIComponent(quoteId)}/workspace/fields/`,
      EMAIL_REQUEST_OPTIONS,
    )).data;
  }

  /** Fill fields ({expected_version, reason, values: [{id, value}]} or person: {employee_id, group}). */
  async fillTechnicalProposalFields(quoteId, payload) {
    return (await apiClient.post(
      `${BASE_URL}/quotes/${encodeURIComponent(quoteId)}/workspace/fields/`,
      payload,
      EMAIL_REQUEST_OPTIONS,
    )).data;
  }

  /** People for a person field: Employee Master Data the user may see, work contacts only. */
  async searchTechnicalProposalFieldPeople(quoteId, query) {
    return (await apiClient.get(
      `${BASE_URL}/quotes/${encodeURIComponent(quoteId)}/workspace/fields/people/`,
      { ...EMAIL_REQUEST_OPTIONS, params: { q: query } },
    )).data;
  }

  /** Finalize: stamp, issue date and "Rev. N"; refused with open_items while anything is open. */
  async finalizeTechnicalProposal(quoteId, payload) {
    return (await apiClient.post(
      `${BASE_URL}/quotes/${encodeURIComponent(quoteId)}/workspace/finalize/`,
      payload,
      EMAIL_REQUEST_OPTIONS,
    )).data;
  }

  /** Technical Proposal folder updated in place (DEC-TP-001): preview, or store new versions. */
  async previewTechnicalProposalFolderUpdate(quoteId) {
    return (await apiClient.get(
      `${BASE_URL}/quotes/${encodeURIComponent(quoteId)}/workspace/folder-update/`,
      { ...EMAIL_REQUEST_OPTIONS, timeout: API_TIMEOUT_UPLOAD },
    )).data;
  }

  async applyTechnicalProposalFolderUpdate(quoteId, requestId) {
    return (await apiClient.post(
      `${BASE_URL}/quotes/${encodeURIComponent(quoteId)}/workspace/folder-update/`,
      { request_id: requestId },
      { ...EMAIL_REQUEST_OPTIONS, timeout: API_TIMEOUT_UPLOAD },
    )).data;
  }

  /** This bid's Technical Proposal folder state and the past bids it can start from. */
  async getTechnicalProposalFolderSource(quoteId) {
    return (await apiClient.get(
      `${BASE_URL}/quotes/${encodeURIComponent(quoteId)}/workspace/folder-source/`,
      EMAIL_REQUEST_OPTIONS,
    )).data;
  }

  /** Copy a past bid's Technical Proposal folder into this bid, in the one-document-per-topic layout. */
  async copyTechnicalProposalFolder(quoteId, sourceDealId, requestId) {
    return (await apiClient.post(
      `${BASE_URL}/quotes/${encodeURIComponent(quoteId)}/workspace/folder-source/`,
      { source_deal_id: sourceDealId, request_id: requestId },
      { ...EMAIL_REQUEST_OPTIONS, timeout: API_TIMEOUT_UPLOAD },
    )).data;
  }

  /** Start this bid's folder from the Rejlers company template (one document per topic). */
  async createTechnicalProposalFolderFromTemplate(quoteId, requestId) {
    return (await apiClient.post(
      `${BASE_URL}/quotes/${encodeURIComponent(quoteId)}/workspace/folder-source/`,
      { template: "rejlers", request_id: requestId },
      EMAIL_REQUEST_OPTIONS,
    )).data;
  }

  /** Start this bid's folder from a past bid's Technical Proposal folder uploaded as a ZIP. */
  async uploadTechnicalProposalFolderZip(quoteId, file, requestId, options = {}) {
    const body = new FormData();
    body.append("file", file);
    body.append("request_id", requestId);
    return (await apiClient.post(
      `${BASE_URL}/quotes/${encodeURIComponent(quoteId)}/workspace/folder-source/`,
      body,
      { ...EMAIL_REQUEST_OPTIONS, timeout: API_TIMEOUT_UPLOAD, onUploadProgress: options.onUploadProgress },
    )).data;
  }

  async getTechnicalProposalReviewSummary(quoteId) {
    return (await apiClient.get(
      `${BASE_URL}/quotes/${encodeURIComponent(quoteId)}/workspace/artifacts/review-summary/`,
      { ...EMAIL_REQUEST_OPTIONS, timeout: API_TIMEOUT_UPLOAD },
    )).data;
  }

  async saveTechnicalProposalLayout(quoteId, payload) {
    return (await apiClient.post(
      `${BASE_URL}/quotes/${encodeURIComponent(quoteId)}/workspace/layout/`,
      payload,
      EMAIL_REQUEST_OPTIONS,
    )).data;
  }

  /** Signature and company stamp placement ON/OFF ({ expected_version, reason, place }); re-renders. */
  async setTechnicalProposalSigning(quoteId, payload) {
    return (await apiClient.post(
      `${BASE_URL}/quotes/${encodeURIComponent(quoteId)}/workspace/signing/`,
      payload,
      EMAIL_REQUEST_OPTIONS,
    )).data;
  }

  async regenerateTechnicalProposalSection(quoteId, sectionKey, payload) {
    return (await apiClient.post(
      `${BASE_URL}/quotes/${encodeURIComponent(quoteId)}/workspace/sections/${encodeURIComponent(sectionKey)}/regenerate/`,
      payload,
      EMAIL_REQUEST_OPTIONS,
    )).data;
  }

  async downloadTechnicalProposalWorkspace(quoteId, format, version) {
    const response = await apiClient.get(
      `${BASE_URL}/quotes/${encodeURIComponent(quoteId)}/workspace/${format}/`,
      {
        ...EMAIL_REQUEST_OPTIONS,
        params: version ? { version } : undefined,
        responseType: "blob",
      },
    );
    return {
      blob: response.data,
      filename: responseFilename(response.headers?.["content-disposition"]),
    };
  }

  async getOpportunityDocumentClassification(
    dealId,
    folderKey,
    fileId,
    { signal } = {},
  ) {
    const response = await apiClient.get(
      `${BASE_URL}/deals/${encodeURIComponent(dealId)}/workspace/folders/${encodeURIComponent(folderKey)}/files/${encodeURIComponent(fileId)}/classification/`,
      { ...EMAIL_REQUEST_OPTIONS, signal },
    );
    return response.data;
  }

  async updateOpportunityDocumentType(dealId, folderKey, fileId, payload) {
    const response = await apiClient.post(
      `${BASE_URL}/deals/${encodeURIComponent(dealId)}/workspace/folders/${encodeURIComponent(folderKey)}/files/${encodeURIComponent(fileId)}/classification/`,
      payload,
      EMAIL_REQUEST_OPTIONS,
    );
    return response.data;
  }

  async retryOpportunityClassification(dealId, folderKey, fileId, payload) {
    const response = await apiClient.post(
      `${BASE_URL}/deals/${encodeURIComponent(dealId)}/workspace/folders/${encodeURIComponent(folderKey)}/files/${encodeURIComponent(fileId)}/classification/retry/`,
      payload,
      EMAIL_REQUEST_OPTIONS,
    );
    return response.data;
  }

  async uploadOpportunityDocumentVersion(
    dealId,
    folderKey,
    fileId,
    file,
    requestId,
    expectedToken,
    revisionNote,
    options = {},
  ) {
    const body = new FormData();
    body.append("file", file);
    body.append("upload_request_id", requestId);
    body.append("expected_token", expectedToken);
    body.append("revision_note", revisionNote);
    const response = await apiClient.post(
      `${BASE_URL}/deals/${encodeURIComponent(dealId)}/workspace/folders/${encodeURIComponent(folderKey)}/files/${encodeURIComponent(fileId)}/versions/upload/`,
      body,
      {
        ...EMAIL_REQUEST_OPTIONS,
        timeout: API_TIMEOUT_UPLOAD,
        onUploadProgress: options.onUploadProgress,
      },
    );
    return response.data;
  }

  async updateOpportunityFolderTag(dealId, folderKey, payload) {
    const response = await apiClient.patch(
      `${BASE_URL}/deals/${encodeURIComponent(dealId)}/workspace/folders/${encodeURIComponent(folderKey)}/tag/`,
      payload,
      EMAIL_REQUEST_OPTIONS,
    );
    return response.data;
  }

  async exportQuotes(ids) {
    const response = await apiClient.post(
      `${BASE_URL}/quotes/export/`,
      { ids: ids.join(",") },
      { responseType: "blob" },
    );
    return response.data;
  }

  async askMailboxEmail(connectionId, payload) {
    return (
      await apiClient.post(
        `${BASE_URL}/mailbox-connections/${encodeURIComponent(connectionId)}/review-assistant/`,
        payload,
        EMAIL_REQUEST_OPTIONS,
      )
    ).data;
  }

  async convertMailboxMessage(connectionId, payload) {
    return (
      await apiClient.post(
        `${BASE_URL}/mailbox-connections/${encodeURIComponent(connectionId)}/convert-to-opportunity/`,
        payload,
        EMAIL_REQUEST_OPTIONS,
      )
    ).data;
  }

  async createMailboxConnection(payload) {
    return (
      await apiClient.post(
        `${BASE_URL}/mailbox-connections/`,
        payload,
        EMAIL_REQUEST_OPTIONS,
      )
    ).data;
  }

  async patchMailboxConnection(connectionId, payload) {
    return (
      await apiClient.patch(
        `${BASE_URL}/mailbox-connections/${connectionId}/`,
        payload,
        EMAIL_REQUEST_OPTIONS,
      )
    ).data;
  }

  async testMailboxConnection(connectionId) {
    return (
      await apiClient.post(
        `${BASE_URL}/mailbox-connections/${connectionId}/test-connection/`,
        {},
        EMAIL_REQUEST_OPTIONS,
      )
    ).data;
  }

  async configureMailboxSync(connectionId, enabled, expectedIdentity) {
    return (
      await apiClient.post(
        `${BASE_URL}/mailbox-connections/${encodeURIComponent(connectionId)}/configure-sync/`,
        {
          enabled,
          ...(expectedIdentity ? { expected_identity: expectedIdentity } : {}),
        },
        EMAIL_REQUEST_OPTIONS,
      )
    ).data;
  }

  async connectOutlook(connectionId) {
    return (
      await apiClient.post(
        `${BASE_URL}/mailbox-connections/${connectionId}/connect-outlook/`,
      )
    ).data;
  }

  async connectMyOutlook() {
    return (
      await apiClient.post(
        `${BASE_URL}/mailbox-connections/connect-my-outlook/`,
      )
    ).data;
  }

  async disconnectOutlook(connectionId) {
    return (
      await apiClient.post(
        `${BASE_URL}/mailbox-connections/${connectionId}/disconnect-outlook/`,
      )
    ).data;
  }

  async getEmailIntakes(params = {}) {
    return (await apiClient.get(`${BASE_URL}/email-intakes/`, { params })).data;
  }

  async getEmailIntake(intakeId) {
    return (await apiClient.get(`${BASE_URL}/email-intakes/${intakeId}/`)).data;
  }

  async downloadEmailIntakeAttachment(intakeId, attachmentId) {
    return (await apiClient.get(
      `${BASE_URL}/email-intakes/${encodeURIComponent(intakeId)}/attachments/${encodeURIComponent(attachmentId)}/`,
      { responseType: 'blob' },
    )).data;
  }

  async getEmailOpportunityMatches(intakeId) {
    return (await apiClient.get(`${BASE_URL}/email-intakes/${encodeURIComponent(intakeId)}/opportunity-matches/`)).data;
  }

  async linkEmailOpportunity(intakeId, payload) {
    return (await apiClient.post(`${BASE_URL}/email-intakes/${encodeURIComponent(intakeId)}/link-opportunity/`, payload)).data;
  }

  async askEmailIntake(intakeId, payload) {
    return (
      await apiClient.post(
        `${BASE_URL}/email-intakes/${encodeURIComponent(intakeId)}/review-assistant/`,
        payload,
        EMAIL_REQUEST_OPTIONS,
      )
    ).data;
  }

  async startEmailIntakeReview(intakeId) {
    return (
      await apiClient.post(
        `${BASE_URL}/email-intakes/${intakeId}/start-review/`,
      )
    ).data;
  }

  async rejectEmailIntake(intakeId, reason) {
    return (
      await apiClient.post(`${BASE_URL}/email-intakes/${intakeId}/reject/`, {
        reason,
      })
    ).data;
  }

  async markEmailIntakeDuplicate(intakeId, payload = {}) {
    return (
      await apiClient.post(
        `${BASE_URL}/email-intakes/${intakeId}/mark-duplicate/`,
        payload,
      )
    ).data;
  }

  async convertEmailIntake(intakeId, payload) {
    return (
      await apiClient.post(
        `${BASE_URL}/email-intakes/${intakeId}/convert-to-opportunity/`,
        payload,
        EMAIL_REQUEST_OPTIONS,
      )
    ).data;
  }
}

export default new SalesService();
