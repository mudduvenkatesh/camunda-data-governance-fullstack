import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '@env/environment';
import {
  StartWorkflowRequest, StartWorkflowResponse,
  CustodianSubmission, StewardSubmission,
  VendorSubmission, OwnerDecisionRequest, ApiResponse
} from '../models/workflow.models';

@Injectable({ providedIn: 'root' })
export class WorkflowApiService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiBase}/workflows`;

  /** POST /api/workflows/start */
  startWorkflow(req: StartWorkflowRequest): Observable<StartWorkflowResponse> {
    return this.http.post<StartWorkflowResponse>(`${this.base}/start`, req);
  }

  /** POST /api/workflows/{id}/custodian */
  submitCustodianReview(correlationId: string, body: CustodianSubmission): Observable<ApiResponse> {
    return this.http.post<ApiResponse>(`${this.base}/${correlationId}/custodian`, body);
  }

  /** POST /api/workflows/{id}/steward */
  submitStewardReview(correlationId: string, body: StewardSubmission): Observable<ApiResponse> {
    return this.http.post<ApiResponse>(`${this.base}/${correlationId}/steward`, body);
  }

  /** POST /api/workflows/{id}/vendor */
  submitVendorResolution(correlationId: string, body: VendorSubmission): Observable<ApiResponse> {
    return this.http.post<ApiResponse>(`${this.base}/${correlationId}/vendor`, body);
  }

  /** POST /api/workflows/{id}/owner */
  submitOwnerDecision(correlationId: string, body: OwnerDecisionRequest): Observable<ApiResponse> {
    return this.http.post<ApiResponse>(`${this.base}/${correlationId}/owner`, body);
  }
}
