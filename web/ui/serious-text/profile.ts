// The serious design's words for its profile page (ui/serious-text.ts): t("serious.profile.<key>"). Hebrew is impersonal, with
// no maqaf and no dashes; English says the same.
import type { PageText } from "../serious-text";

const text: PageText = {
  he: {
    contact: "דרכי קשר", facts: "פרטים נוספים", addLinkedin: "להוסיף לינקדאין",
    passed: "{ok} מתוך {all} בדיקות עברו.",
    leftNone: "הפרופיל מלא.", leftOne: "עוד אחת, והפרופיל מלא.", leftTwo: "עוד שתיים, והפרופיל מלא.", leftMany: "עוד {n}, והפרופיל מלא.",
    foldOk: "הכול תקין, מקופל", foldOne: "חסר פרט אחד, מקופל", foldMany: "חסרים {n} פרטים, מקופל",
    update: "לעדכן", viaChat: "עדכון דרך שיחה",
    way: "הדרך עד עכשיו",
    rolesOne: "תפקיד אחד", rolesMany: "{n} תפקידים", studiesOne: "תעודה אחת", studiesMany: "{n} תעודות",
    editWhich: "עריכה: ניסיון והשכלה", editRoles: "עריכת הניסיון", editStudies: "עריכת ההשכלה",
    legendRole: "תפקיד", legendStudy: "לימודים", legendToday: "היום", legendHint: "לחיצה על פס פותחת את הפרטים שלו",
    noDesc: "חסר תיאור", undated: "בלי תאריכים",
    earlier: "הקודם בציר הזמן", later: "הבא בציר הזמן", closeDetail: "סגירת הפרטים",
    skillsOne: "כישור אחד", skillsMany: "{n} כישורים",
    projectsOne: "פרויקט אחד", projectsMany: "{n} פרויקטים", noLink: "בלי קישור",
    rest: "עוד בפרופיל", otherNote: "חלק בלי תצוגה משלו, נערך כמו שהוא כתוב.",
  },
  en: {
    contact: "Contact", facts: "More details", addLinkedin: "Add LinkedIn",
    passed: "{ok} of {all} checks pass.",
    leftNone: "The profile is complete.", leftOne: "One more and the profile is complete.", leftTwo: "Two more and the profile is complete.", leftMany: "{n} more and the profile is complete.",
    foldOk: "All good, folded", foldOne: "One thing missing, folded", foldMany: "{n} things missing, folded",
    update: "Update", viaChat: "Update in a conversation",
    way: "The way so far",
    rolesOne: "1 role", rolesMany: "{n} roles", studiesOne: "1 qualification", studiesMany: "{n} qualifications",
    editWhich: "Edit: experience and education", editRoles: "Edit experience", editStudies: "Edit education",
    legendRole: "Role", legendStudy: "Studies", legendToday: "Today", legendHint: "Click a bar to open its details",
    noDesc: "No description", undated: "No dates",
    earlier: "Earlier on the timeline", later: "Later on the timeline", closeDetail: "Close the details",
    skillsOne: "1 skill", skillsMany: "{n} skills",
    projectsOne: "1 project", projectsMany: "{n} projects", noLink: "No link",
    rest: "More in the profile", otherNote: "A part with no view of its own, edited as it is written.",
  },
};
export default text;
