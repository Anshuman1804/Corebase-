import axios from "axios";

const BASE = process.env.REACT_APP_BACKEND_URL;
export const API = `${BASE}/api`;

export const api = axios.create({
    baseURL: API,
    headers: { "Content-Type": "application/json" },
});

export const endpoints = {
    topology: () => api.get("/topology").then((r) => r.data),
    metrics: () => api.get("/metrics").then((r) => r.data),
    serviceMetrics: (s) => api.get(`/metrics/${s}`).then((r) => r.data),
    invoke: (service, path, method = "GET", body) =>
        method === "GET"
            ? api.get(`/gateway/${service}/${path}`).then((r) => r.data)
            : api.post(`/gateway/${service}/${path}`, body || {}).then((r) => r.data),
    // pipelines
    pipelines: () => api.get("/pipelines").then((r) => r.data),
    triggerPipeline: (body) => api.post("/pipelines/trigger", body).then((r) => r.data),
    getPipeline: (id) => api.get(`/pipelines/${id}`).then((r) => r.data),
    rollback: (id) => api.post(`/pipelines/${id}/rollback`).then((r) => r.data),
    // deployments
    deployments: () => api.get("/deployments").then((r) => r.data),
    updateDeployment: (svc, body) => api.put(`/deployments/${svc}`, body).then((r) => r.data),
    promoteCanary: (svc) => api.post(`/deployments/${svc}/promote`).then((r) => r.data),
    // load tests
    loadTests: () => api.get("/load-tests").then((r) => r.data),
    startLoadTest: (body) => api.post("/load-tests", body).then((r) => r.data),
    // chaos
    chaos: () => api.get("/chaos").then((r) => r.data),
    triggerChaos: (body) => api.post("/chaos", body).then((r) => r.data),
    // flags
    flags: () => api.get("/flags").then((r) => r.data),
    upsertFlag: (body) => api.post("/flags", body).then((r) => r.data),
    deleteFlag: (key) => api.delete(`/flags/${key}`).then((r) => r.data),
    // security
    security: () => api.get("/security").then((r) => r.data),
    // costs
    costs: () => api.get("/costs").then((r) => r.data),
    // logs
    logs: (params = {}) => api.get("/logs", { params }).then((r) => r.data),
    // alerts
    alerts: () => api.get("/alerts").then((r) => r.data),
    ackAlert: (id) => api.post(`/alerts/${id}/ack`).then((r) => r.data),
    // artifacts
    artifactsTree: () => api.get("/artifacts/tree").then((r) => r.data),
    artifactFile: (path) => api.get("/artifacts/file", { params: { path } }).then((r) => r.data),
    // assistant
    assistant: (body) => api.post("/assistant/chat", body).then((r) => r.data),
    assistantHistory: (sid) => api.get(`/assistant/history/${sid}`).then((r) => r.data),
};
