import { useState, useEffect } from 'react';
import { getAllProjects } from '../services/projectsDb';
import { getStaleProjects } from '../services/pgsRules';

/**
 * Hook: detects stale BUILD projects on mount.
 * Returns the first critical stale project (if any) for the StaleAlertModal.
 */
export function useStaleDetection() {
  const [staleProject, setStaleProject] = useState(null);
  const [dismissed, setDismissed] = useState(new Set());

  useEffect(() => {
    const check = async () => {
      const projects = await getAllProjects();
      const stale = getStaleProjects(projects);
      // Find first critical that hasn't been dismissed this session
      const critical = stale.find(p => p.stale.status === 'critical' && !dismissed.has(p.id));
      setStaleProject(critical || null);
    };
    check();
  }, [dismissed]);

  const dismiss = (projectId) => {
    setDismissed(prev => new Set([...prev, projectId]));
    setStaleProject(null);
  };

  const refresh = async () => {
    const projects = await getAllProjects();
    const stale = getStaleProjects(projects);
    const critical = stale.find(p => p.stale.status === 'critical' && !dismissed.has(p.id));
    setStaleProject(critical || null);
  };

  return { staleProject, dismiss, refresh };
}
