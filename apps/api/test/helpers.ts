// Every state-changing request from our own website has these headers (ADR-004)
export const FROM_OUR_SITE = {
  Origin: 'http://localhost:3000',
  'Content-Type': 'application/json',
};
