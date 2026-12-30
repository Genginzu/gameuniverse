import { useContext } from "react";
import {
  GlobalSyncJobsContext,
  type GlobalSyncJobs,
} from "@/components/providers/GlobalSyncJobsProvider";

/** Global sync loops owned by the admin shell (see GlobalSyncJobsProvider). */
export function useGlobalSyncJobs(): GlobalSyncJobs {
  const jobs = useContext(GlobalSyncJobsContext);
  if (!jobs) throw new Error("useGlobalSyncJobs must be used inside GlobalSyncJobsProvider");
  return jobs;
}
