
import { Project } from "../types";
import { dbService } from "./db";

export const importExportService = {
  
  /**
   * Exports a single project to a JSON file.
   */
  exportProject(project: Project): void {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(project, null, 2));
    const downloadAnchorNode = document.createElement('a');
    downloadAnchorNode.setAttribute("href", dataStr);
    downloadAnchorNode.setAttribute("download", `greyhat_project_${project.name.replace(/\s+/g, '_')}_${Date.now()}.json`);
    document.body.appendChild(downloadAnchorNode);
    downloadAnchorNode.click();
    downloadAnchorNode.remove();
  },

  /**
   * Imports a single project from a JSON file.
   */
  async importProject(file: File): Promise<Project> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = async (event) => {
        try {
          const json = JSON.parse(event.target?.result as string);
          
          if (!json.id || !json.name || !Array.isArray(json.scope)) {
            throw new Error("Invalid Greyhat Project File format.");
          }

          const newProject: Project = {
            ...json,
            id: crypto.randomUUID(),
            name: `${json.name} (Imported)`,
            createdAt: Date.now()
          };

          await dbService.saveProject(newProject);
          resolve(newProject);
        } catch (e) {
          reject(e);
        }
      };
      reader.onerror = (e) => reject(e);
      reader.readAsText(file);
    });
  },

  /**
   * Exports ALL projects and data to a single JSON backup file.
   */
  async exportSystemBackup(): Promise<void> {
    const projects = await dbService.getProjects();
    const backup = {
      version: "4.5.0",
      timestamp: Date.now(),
      projects: projects
    };
    
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(backup, null, 2));
    const downloadAnchorNode = document.createElement('a');
    downloadAnchorNode.setAttribute("href", dataStr);
    downloadAnchorNode.setAttribute("download", `greyhat_full_backup_${Date.now()}.json`);
    document.body.appendChild(downloadAnchorNode);
    downloadAnchorNode.click();
    downloadAnchorNode.remove();
  },

  /**
   * Restores a system backup from a JSON file.
   * Merges with existing data (Upsert based on ID).
   */
  async importSystemBackup(file: File): Promise<void> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = async (event) => {
        try {
          const json = JSON.parse(event.target?.result as string);
          
          if (!json.projects || !Array.isArray(json.projects)) {
             throw new Error("Invalid Backup File: Missing projects array.");
          }

          for (const proj of json.projects) {
              // We assume ID collision is intentional (update) or distinct (insert)
              // If distinct, we might want to regen ID, but for backup/restore, keeping ID is usually desired.
              await dbService.saveProject(proj);
          }
          
          resolve();
        } catch (e) {
          reject(e);
        }
      };
      reader.onerror = (e) => reject(e);
      reader.readAsText(file);
    });
  }
};
