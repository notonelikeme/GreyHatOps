
import { Project, Target, Finding, PoC, Asset } from "../types";

// A lightweight, dependency-free IndexedDB wrapper
const DB_NAME = 'GreyhatOS_DB';
const DB_VERSION = 1;

export const dbService = {
  db: null as IDBDatabase | null,

  async init() {
    return new Promise<void>((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;
        // Projects Store - Acts as the primary document store
        if (!db.objectStoreNames.contains('projects')) {
          const projectStore = db.createObjectStore('projects', { keyPath: 'id' });
          projectStore.createIndex('createdAt', 'createdAt', { unique: false });
        }
      };

      request.onsuccess = (event) => {
        this.db = (event.target as IDBOpenDBRequest).result;
        resolve();
      };

      request.onerror = (event) => {
        console.error("IndexedDB error:", event);
        reject("Could not open local database");
      };
    });
  },

  async getProjects(): Promise<Project[]> {
    if (!this.db) await this.init();
    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(['projects'], 'readonly');
      const store = transaction.objectStore('projects');
      const request = store.getAll();
      request.onsuccess = () => resolve(request.result || []);
      request.onerror = () => reject(request.error);
    });
  },

  async getProject(id: string): Promise<Project | undefined> {
    if (!this.db) await this.init();
    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(['projects'], 'readonly');
      const store = transaction.objectStore('projects');
      const request = store.get(id);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  },

  async saveProject(project: Project): Promise<void> {
    if (!this.db) await this.init();
    // Ensure timestamp
    project.updatedAt = Date.now();
    
    return new Promise<void>((resolve, reject) => {
      const transaction = this.db!.transaction(['projects'], 'readwrite');
      const store = transaction.objectStore('projects');
      const request = store.put(project);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  },

  async deleteProject(id: string): Promise<void> {
    if (!this.db) await this.init();
    return new Promise<void>((resolve, reject) => {
      const transaction = this.db!.transaction(['projects'], 'readwrite');
      const store = transaction.objectStore('projects');
      const request = store.delete(id);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  },

  // --- Granular Target Methods (Operating on Project Document) ---

  async getTargetsByProject(projectId: string): Promise<Target[]> {
    const project = await this.getProject(projectId);
    return project ? (project.assets as Target[]) : [];
  },

  async saveTarget(target: Target): Promise<void> {
    if (!target.projectId) throw new Error("Target must have a projectId");
    const project = await this.getProject(target.projectId);
    if (!project) throw new Error("Project not found");

    const assetIndex = project.assets.findIndex(a => a.id === target.id);
    const updatedAsset = { 
        ...target, 
        updatedAt: Date.now(),
        // Ensure compatibility with Asset type
        value: target.value || target.domain || '',
        type: target.type || 'url',
        status: target.status || 'unknown'
    } as Asset;

    if (assetIndex >= 0) {
        project.assets[assetIndex] = updatedAsset;
    } else {
        updatedAsset.createdAt = Date.now();
        project.assets.push(updatedAsset);
    }
    
    await this.saveProject(project);
  },

  // --- Granular Finding Methods ---

  async getFindingsByProject(projectId: string): Promise<Finding[]> {
    const project = await this.getProject(projectId);
    return project ? project.findings : [];
  },

  async saveFinding(finding: Finding): Promise<void> {
    if (!finding.projectId && !finding.id) throw new Error("Finding requires context");
    
    // Fallback: If no projectId, try to find the project that contains this finding or error out.
    // In this app, we mostly pass projectId.
    // For this implementation, we assume projectId is provided or we can't save effectively without scanning all projects.
    if (!finding.projectId) {
       console.warn("saveFinding called without projectId. Attempting to infer not supported in strict mode.");
       return; 
    }

    const project = await this.getProject(finding.projectId);
    if (!project) throw new Error("Project not found");

    const index = project.findings.findIndex(f => f.id === finding.id);
    const updatedFinding = { ...finding, updatedAt: Date.now() };

    if (index >= 0) {
        project.findings[index] = updatedFinding;
    } else {
        updatedFinding.createdAt = Date.now();
        project.findings.push(updatedFinding);
    }

    await this.saveProject(project);
  },

  // --- PoC Methods ---

  async savePoC(poc: PoC): Promise<void> {
     const project = await this.getProject(poc.projectId);
     if (!project) throw new Error("Project not found");

     if (!project.pocs) project.pocs = [];
     
     const index = project.pocs.findIndex(p => p.id === poc.id);
     const updatedPoC = { ...poc, updatedAt: Date.now() };

     if (index >= 0) {
         project.pocs[index] = updatedPoC;
     } else {
         updatedPoC.createdAt = Date.now();
         project.pocs.push(updatedPoC);
     }
     
     // Also update the finding's simple pocCode field for backward compatibility
     const finding = project.findings.find(f => f.id === poc.findingId);
     if (finding) {
         finding.pocCode = poc.code;
         finding.updatedAt = Date.now();
     }

     await this.saveProject(project);
  }
};
