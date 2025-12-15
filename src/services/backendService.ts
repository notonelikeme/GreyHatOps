
import { AgentStatus } from "../types";

const BACKEND_URL = "http://localhost:8000"; // Standard local Docker port

export interface BackendTask {
    tool: string;
    target: string;
    args: string[];
}

export interface TaskResponse {
    taskId: string;
    status: 'QUEUED' | 'RUNNING' | 'FAILED';
    message: string;
}

export const backendService = {
    
    /**
     * Checks if the Docker Orchestrator is running and accessible.
     */
    async checkHealth(): Promise<boolean> {
        try {
            const controller = new AbortController();
            const id = setTimeout(() => controller.abort(), 2000);
            const res = await fetch(`${BACKEND_URL}/health`, { signal: controller.signal });
            clearTimeout(id);
            return res.ok;
        } catch (e) {
            return false;
        }
    },

    /**
     * Dispatches a real execution task to the backend agent swarm.
     */
    async dispatchTask(task: BackendTask): Promise<TaskResponse> {
        try {
            const res = await fetch(`${BACKEND_URL}/api/v1/dispatch`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(task)
            });

            if (!res.ok) {
                throw new Error(`Backend Error: ${res.statusText}`);
            }

            return await res.json();
        } catch (e: any) {
            throw new Error(`Connection Failed: ${e.message}. Is the Docker backend running?`);
        }
    },

    /**
     * Polls for task output.
     */
    async getTaskResult(taskId: string) {
        const res = await fetch(`${BACKEND_URL}/api/v1/results/${taskId}`);
        return res.json();
    }
};
