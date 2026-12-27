// Demo business configuration. In a production build this would live in the
// database and be editable from the admin dashboard; for the demo it is a
// single, clearly-labelled config object the whole API reads from.
export const business = {
  name: "Marlowe & Finch Studio",
  tagline: "Hair, skin and massage — by appointment",
  demo: true,
  // Minutes from midnight, business-local wall clock.
  openMinutes: 9 * 60, // 09:00
  closeMinutes: 18 * 60, // 18:00
  closedDays: [0], // Sunday (0 = Sunday … 6 = Saturday)
  slotStepMinutes: 15,
  maxAdvanceDays: 60,
};
