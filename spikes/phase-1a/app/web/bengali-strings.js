/**
 * Bengali versions of the words React Aria speaks by itself.
 * React Aria ships no Bengali, so without these a Bengali screen reader user hears English.
 * Anything not listed here stays English; `untranslated` names those packages.
 */
import english from "react-aria-components/i18n/en-US";

const count = (n, t, noun) => `${t.number(n)}টি ${noun}`;

const bengali = {
  "@react-aria/tree": { expand: "খুলুন", collapse: "গুটিয়ে নিন" },
  "@react-aria/toast": { close: "বন্ধ করুন", notifications: (e, t) => `${count(e.count, t, "বিজ্ঞপ্তি")}।` },
  "@react-aria/searchfield": { "Clear search": "খোঁজা মুছুন" },
  "@react-aria/overlays": { dismiss: "বন্ধ করুন" },
  "@react-aria/menu": { longPressMessage: "মেনু খুলতে চেপে ধরে রাখুন বা Alt ও নিচের তীর চাপুন" },
  "@react-aria/gridlist": {
    hasActionAnnouncement: "এই সারিতে কাজ আছে",
    hasLinkAnnouncement: (e) => `এই সারিতে লিংক আছে: ${e.link}`,
  },
  "@react-aria/grid": {
    select: "বাছুন",
    selectedItem: (e) => `${e.item} বাছা হয়েছে।`,
    deselectedItem: (e) => `${e.item} বাছাই থেকে বাদ।`,
    selectedCount: (e, t) => (e.count === 0 ? "কিছু বাছা নেই।" : `${count(e.count, t, "বাছা হয়েছে")}।`),
    selectedAll: "সব বাছা হয়েছে।",
    longPressToSelect: "বাছাই শুরু করতে চেপে ধরে রাখুন।",
  },
  "@react-aria/combobox": {
    focusAnnouncement: (e) =>
      `${e.isGroupChange ? `দল ${e.groupTitle}। ` : ""}${e.optionText}${e.isSelected ? ", বাছা আছে" : ""}`,
    countAnnouncement: (e, t) => `${count(e.optionCount, t, "বিকল্প আছে")}।`,
    selectedAnnouncement: (e) => `${e.optionText}, বাছা হয়েছে`,
    buttonLabel: "বিকল্প দেখান",
    listboxLabel: "বিকল্প",
  },
  "@react-aria/dnd": {
    dragItem: (e) => `${e.itemText} সরান`,
    dragSelectedItems: (e, t) => `বাছা ${count(e.count, t, "জিনিস")} সরান`,
    dragDescriptionKeyboard: "সরানো শুরু করতে Enter চাপুন।",
    dragDescriptionKeyboardAlt: "সরানো শুরু করতে Alt ও Enter চাপুন।",
    dragDescriptionTouch: "সরানো শুরু করতে দুবার টোকা দিন।",
    dragDescriptionVirtual: "সরানো শুরু করতে ক্লিক করুন।",
    dragDescriptionLongPress: "সরানো শুরু করতে চেপে ধরে রাখুন।",
    dragSelectedKeyboard: (e, t) => `বাছা ${count(e.count, t, "জিনিস")} সরাতে Enter চাপুন।`,
    dragSelectedKeyboardAlt: (e, t) => `বাছা ${count(e.count, t, "জিনিস")} সরাতে Alt ও Enter চাপুন।`,
    dragSelectedLongPress: (e, t) => `বাছা ${count(e.count, t, "জিনিস")} সরাতে চেপে ধরে রাখুন।`,
    dragStartedKeyboard: "সরানো শুরু হয়েছে। জায়গা বাছতে Tab, রাখতে Enter, বাদ দিতে Escape চাপুন।",
    dragStartedTouch: "সরানো শুরু হয়েছে। জায়গায় গিয়ে দুবার টোকা দিন।",
    dragStartedVirtual: "সরানো শুরু হয়েছে। জায়গায় গিয়ে ক্লিক করুন বা Enter চাপুন।",
    endDragKeyboard: "সরানো চলছে। বাদ দিতে Enter চাপুন।",
    endDragTouch: "সরানো চলছে। বাদ দিতে দুবার টোকা দিন।",
    endDragVirtual: "সরানো চলছে। বাদ দিতে ক্লিক করুন।",
    dropDescriptionKeyboard: "রাখতে Enter চাপুন। বাদ দিতে Escape চাপুন।",
    dropDescriptionTouch: "রাখতে দুবার টোকা দিন।",
    dropDescriptionVirtual: "রাখতে ক্লিক করুন।",
    dropCanceled: "সরানো বাদ দেওয়া হয়েছে।",
    dropComplete: "সরানো শেষ।",
    dropIndicator: "রাখার জায়গা",
    dropOnRoot: "এখানে রাখুন",
    dropOnItem: (e) => `${e.itemText}-এর উপর রাখুন`,
    insertBefore: (e) => `${e.itemText}-এর আগে রাখুন`,
    insertBetween: (e) => `${e.beforeItemText} ও ${e.afterItemText}-এর মাঝে রাখুন`,
    insertAfter: (e) => `${e.itemText}-এর পরে রাখুন`,
  },
};

export const untranslated = Object.keys(english).filter((name) => !bengali[name]);

/** React Aria reads its words from here if they are set before its first component is drawn. */
export function useBengaliStrings() {
  const words = Object.fromEntries(Object.entries(english).map(([name, own]) => [name, { ...own, ...bengali[name] }]));
  window[Symbol.for("react-aria.i18n.locale")] = "bn-BD";
  window[Symbol.for("react-aria.i18n.strings")] = words;
}
