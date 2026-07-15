/** ANAF company-lookup seam (CUI → firm identity, used at PJ checkout). */
export interface AnafCompany {
  found: boolean;
  name?: string;
  regCom?: string;
  address?: string;
  vatPayer?: boolean;
}

export interface AnafProvider {
  readonly isDemo: boolean;
  /** cui: bare numeric form (no RO prefix). */
  lookupCui(cui: string): Promise<AnafCompany>;
}
