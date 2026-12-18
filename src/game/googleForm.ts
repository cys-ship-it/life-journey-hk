export interface GoogleFormConfig {
  actionUrl: string;
  viewUrl?: string;
  entries: {
    classGroup: string;
    playerName: string;
    electives: string;
    route: string;
    jobTitle: string;
    statsSummary: string;
    lifeGoal: string;
    mc1: string;
    mc2: string;
    text1: string;
    text2: string;
  };
}

const STORAGE_FORM_KEY = 'lj_google_form_cfg';

const DEFAULT_GOOGLE_FORM_CONFIG: GoogleFormConfig = {
  actionUrl: 'https://docs.google.com/forms/d/e/1FAIpQLSdNatsGqUSfEkZv5P4AC01loagxvaCJeVI3AEblv_j7CKVnnA/formResponse',
  viewUrl: 'https://docs.google.com/forms/d/e/1FAIpQLSdNatsGqUSfEkZv5P4AC01loagxvaCJeVI3AEblv_j7CKVnnA/viewform',
  entries: {
    classGroup: 'entry.1874970785',
    playerName: 'entry.1972054889',
    electives: 'entry.1487378886',
    route: 'entry.680170893',
    jobTitle: 'entry.1322601020',
    statsSummary: 'entry.461155143',
    lifeGoal: 'entry.1075302428',
    mc1: 'entry.111101881',
    mc2: 'entry.100817480',
    text1: 'entry.157799056',
    text2: 'entry.1715562675',
  },
};

export function loadGoogleFormConfig(): GoogleFormConfig | null {
  const envRaw = process.env.NEXT_PUBLIC_GOOGLE_FORM_CONFIG;
  if (envRaw) {
    try {
      return JSON.parse(envRaw) as GoogleFormConfig;
    } catch {
      // ignore invalid env json
    }
  }
  if (typeof window !== 'undefined') {
    try {
      const localRaw = localStorage.getItem(STORAGE_FORM_KEY);
      if (localRaw) return JSON.parse(localRaw) as GoogleFormConfig;
    } catch {
      // ignore
    }
  }
  return DEFAULT_GOOGLE_FORM_CONFIG;
}

export function saveGoogleFormConfig(rawJson: string): GoogleFormConfig {
  const cleaned = rawJson.trim().replace(/^NEXT_PUBLIC_GOOGLE_FORM_CONFIG=/, '');
  const parsed = JSON.parse(cleaned) as GoogleFormConfig;
  if (!parsed.actionUrl || !parsed.entries?.playerName) {
    throw new Error('格式不正確，請貼上 Apps Script 印出的 JSON 設定。');
  }
  localStorage.setItem(STORAGE_FORM_KEY, JSON.stringify(parsed));
  return parsed;
}

export interface PlayerSubmissionPayload {
  classGroup: string;
  playerName: string;
  electives: string;
  route: string;
  jobTitle: string;
  statsSummary: string;
  lifeGoal: string;
  mc1: string;
  mc2: string;
  text1: string;
  text2: string;
}

export function buildPrefilledFormUrl(
  cfg: GoogleFormConfig,
  row: PlayerSubmissionPayload
): string {
  const base = cfg.viewUrl ?? cfg.actionUrl.replace(/\/formResponse$/, '/viewform');
  const params = new URLSearchParams();
  params.append('usp', 'pp_url');
  params.append(cfg.entries.classGroup, row.classGroup);
  params.append(cfg.entries.playerName, row.playerName);
  params.append(cfg.entries.electives, row.electives);
  params.append(cfg.entries.route, row.route);
  params.append(cfg.entries.jobTitle, row.jobTitle);
  params.append(cfg.entries.statsSummary, row.statsSummary);
  params.append(cfg.entries.lifeGoal, row.lifeGoal);
  if (row.mc1) params.append(cfg.entries.mc1, row.mc1);
  if (row.mc2) params.append(cfg.entries.mc2, row.mc2);
  params.append(cfg.entries.text1, row.text1);
  params.append(cfg.entries.text2, row.text2);
  return `${base}?${params.toString()}`;
}

export async function submitToGoogleForm(
  cfg: GoogleFormConfig,
  rows: PlayerSubmissionPayload[]
): Promise<void> {
  await Promise.all(
    rows.map((row) => {
      const fd = new URLSearchParams();
      fd.append(cfg.entries.classGroup, row.classGroup);
      fd.append(cfg.entries.playerName, row.playerName);
      fd.append(cfg.entries.electives, row.electives);
      fd.append(cfg.entries.route, row.route);
      fd.append(cfg.entries.jobTitle, row.jobTitle);
      fd.append(cfg.entries.statsSummary, row.statsSummary);
      fd.append(cfg.entries.lifeGoal, row.lifeGoal);
      if (row.mc1) fd.append(cfg.entries.mc1, row.mc1);
      if (row.mc2) fd.append(cfg.entries.mc2, row.mc2);
      fd.append(cfg.entries.text1, row.text1);
      fd.append(cfg.entries.text2, row.text2);

      return fetch(cfg.actionUrl, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
        body: fd.toString(),
      });
    })
  );
}
