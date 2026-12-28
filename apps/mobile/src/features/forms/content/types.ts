export interface SectionContent {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
  /** Ordered steps, shown as 1. 2. 3. */
  numbered?: string[];
  /** Two-column table rows. */
  rows?: { label: string; value: string }[];
  afterBullets?: string[];
  subsections?: SectionContent[];
}
