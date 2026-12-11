import { createClient } from "@supabase/supabase-js";
import { LANGS, DICT } from "./i18n.js";

const SUPABASE_URL = __SUPABASE_URL__;
const SUPABASE_ANON_KEY = __SUPABASE_ANON_KEY__;

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  console.warn("Missing SUPABASE_URL or SUPABASE_ANON_KEY. Configure environment variables before running the app.");
}

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { experimental: { passkey: true } } });

const defaults = {
  landing: {
    brandName: "NephroRounds Studio",
    brandTagline: "Editable nephrology morning report",
    loginHeadline: "Build each round yourself.",
    loginLead: "Edit the schedule, presenters, guests, photos, introductions, questions, and the meeting link from the admin console.",
    heroBadge: "Nephrology case conference",
    heroHeadline: "Schedule. Speakers. Guests. Questions. All editable.",
heroImage: "https://vjyzwqiehyfzjnebtiwv.supabase.co/storage/v1/object/public/public-images/landing/db1ddd79-1807-42bd-8262-481ecdd62e56/16b4acb4-6484-47ab-848a-718287d5375e.jpeg",    metrics: [
      { value: "Edit", label: "Calendar" },
      { value: "Upload", label: "Photos" },
      { value: "Lock", label: "Answers" }
    ],
    cards: [
      { title: "Admin-controlled content", text: "Add as many presenters and guests as you want, with photos and affiliations." },
      { title: "Flexible calendar", text: "Each item can have its own date, time, topic, and notes." },
      { title: "Locked responses", text: "Users choose an answer, write a reason, and cannot edit after submitting." }
    ]
  },
  meeting: {
    enabled: true,
    reportHeading: "Nephrology Morning Report",
    reportSubheading: "Schedule, speakers, video access, and locked audience responses.",
    title: "Nephrology Morning Report",
    time: "08:30 - 09:00",
    url: "https://meet.google.com/",
    notes: "Today: high-yield nephrology cases, action items for admitted patients, and teaching points for the team."
  },
  appearance: {
    scheduleHeight: 165,
    heroHeight: 330,
    avatarSize: 74,
    panelPadding: 18,
    brandAlign: "left"
  }
};

let currentUser = null;
let currentLang = detectLanguage();
let draftAnswers = {};
let mediaStream = null;
let localMedia = { mic: false, camera: false, status: "Mic and camera are off." };
let presenterMode = { presenting: false, mic: false, camera: false, background: "clean" };

let state = {
  settings: structuredClone(defaults),
  users: [],
  schedule: [],
  people: [],
  questions: [],
  answers: [],
  announcements: [],
  liveMessages: [],
  handRaises: [],
  mediaControls: [],
  programs: [],
  lessons: [],
  progress: [],
  trainingReady: false,
  updateFilter: "all",
  selectedProgramId: null,
  adminProgramId: null,
  projects: [],
  projectInterest: [],
  projectsReady: false,
  projectFilter: "all",
  activity: [],
  activityReady: false,
  unseenAlerts: 0
};

const $ = id => document.getElementById(id);

const els = {
  loginView: $("loginView"),
  appView: $("appView"),
  loginForm: $("loginForm"),
  username: $("username"),
  password: $("password"),
  todayText: $("todayText"),
  appShellName: $("appShellName"),
  profileName: $("profileName"),
  profileRole: $("profileRole"),
  logoutBtn: $("logoutBtn"),
  reportTab: $("reportTab"),
  profileTab: $("profileTab"),
  presenterTab: $("presenterTab"),
  adminTab: $("adminTab"),
  reportView: $("reportView"),
  profileView: $("profileView"),
  presenterView: $("presenterView"),
  adminView: $("adminView"),
  meetingLink: $("meetingLink"),
  videoRoom: $("videoRoom"),
  videoRoomFrame: $("videoRoomFrame"),
  videoRoomPopout: $("videoRoomPopout"),
  videoRoomLeave: $("videoRoomLeave"),
  videoHostPanel: $("videoHostPanel"),
  liveSlides: $("liveSlides"),
  liveSlidesTitle: $("liveSlidesTitle"),
  liveSlidesPage: $("liveSlidesPage"),
  liveSlidesPrev: $("liveSlidesPrev"),
  liveSlidesNext: $("liveSlidesNext"),
  liveSlidesStop: $("liveSlidesStop"),
  liveSlidesFull: $("liveSlidesFull"),
  liveSlidesStage: $("liveSlidesStage"),
  liveSlidesCanvas: $("liveSlidesCanvas"),
  liveSlidesPptx: $("liveSlidesPptx"),
  liveSlidesNote: $("liveSlidesNote"),
  liveSlidesGate: $("liveSlidesGate"),
  videoAllowAll: $("videoAllowAll"),
  videoMuteAll: $("videoMuteAll"),
  videoParticipants: $("videoParticipants"),
  videoSummary: $("videoSummary"),
  videoRaiseHand: $("videoRaiseHand"),
  videoRecord: $("videoRecord"),
  videoRecStatus: $("videoRecStatus"),
  videoRecBadge: $("videoRecBadge"),
  copyMeetingLink: $("copyMeetingLink"),
  reportHeading: $("reportHeading"),
  reportSubheading: $("reportSubheading"),
  meetingCard: $("meetingCard"),
  notificationTitle: $("notificationTitle"),
  notificationText: $("notificationText"),
  enableReminder: $("enableReminder"),
  enableReminderLabel: $("enableReminderLabel"),
  reminderForm: $("reminderForm"),
  reminderEnabled: $("reminderEnabled"),
  reminderDayBefore: $("reminderDayBefore"),
  reminderHourBefore: $("reminderHourBefore"),
  reminderTimezone: $("reminderTimezone"),
  sendTestReminder: $("sendTestReminder"),
  reminderLog: $("reminderLog"),
  reminderConnection: $("reminderConnection"),
  meetingTitle: $("meetingTitle"),
  meetingMeta: $("meetingMeta"),
  meetingNotes: $("meetingNotes"),
  localMediaPreview: $("localMediaPreview"),
  userMicToggle: $("userMicToggle"),
  userCameraToggle: $("userCameraToggle"),
  stopMediaBtn: $("stopMediaBtn"),
  mediaStatus: $("mediaStatus"),
  mediaAccessLabel: $("mediaAccessLabel"),
  submitState: $("submitState"),
  lockedLabel: $("lockedLabel"),
  schedule: $("schedule"),
  presenters: $("presenters"),
  guests: $("guests"),
  questions: $("questions"),
  submitAnswers: $("submitAnswers"),
  liveMessages: $("liveMessages"),
  liveMessageForm: $("liveMessageForm"),
  liveMessageInput: $("liveMessageInput"),
  raiseHandBtn: $("raiseHandBtn"),
  handRaiseStatus: $("handRaiseStatus"),
  slideViewerPanel: $("slideViewerPanel"),
  slideViewerTitle: $("slideViewerTitle"),
  slideFrame: $("slideFrame"),
  slideOpenLink: $("slideOpenLink"),
  closeSlides: $("closeSlides"),
  meetingForm: $("meetingForm"),
  adminReportHeading: $("adminReportHeading"),
  adminReportSubheading: $("adminReportSubheading"),
  adminMeetingTitle: $("adminMeetingTitle"),
  adminMeetingTime: $("adminMeetingTime"),
  adminMeetingUrl: $("adminMeetingUrl"),
  adminMeetingNotes: $("adminMeetingNotes"),
  clearMeeting: $("clearMeeting"),
  scheduleForm: $("scheduleForm"),
  scheduleId: $("scheduleId"),
  scheduleDate: $("scheduleDate"),
  scheduleTime: $("scheduleTime"),
  scheduleEndTime: $("scheduleEndTime"),
  scheduleTopic: $("scheduleTopic"),
  scheduleNotes: $("scheduleNotes"),
  scheduleRecordingUrl: $("scheduleRecordingUrl"),
  scheduleRecordingFile: $("scheduleRecordingFile"),
  scheduleRecordingData: $("scheduleRecordingData"),
  scheduleSlidesUrl: $("scheduleSlidesUrl"),
  scheduleSlidesFile: $("scheduleSlidesFile"),
  scheduleSlidesData: $("scheduleSlidesData"),
  scheduleSlidesName: $("scheduleSlidesName"),
  scheduleSlidesType: $("scheduleSlidesType"),
  cancelScheduleEdit: $("cancelScheduleEdit"),
  scheduleAdminList: $("scheduleAdminList"),
  personForm: $("personForm"),
  personId: $("personId"),
  personType: $("personType"),
  personName: $("personName"),
  personRole: $("personRole"),
  personInstitution: $("personInstitution"),
  personLocation: $("personLocation"),
  personPhoto: $("personPhoto"),
  personPhotoData: $("personPhotoData"),
  personIntro: $("personIntro"),
  cancelPersonEdit: $("cancelPersonEdit"),
  peopleAdminList: $("peopleAdminList"),
  questionForm: $("questionForm"),
  questionId: $("questionId"),
  questionText: $("questionText"),
  questionCorrect: $("questionCorrect"),
  questionOptions: $("questionOptions"),
  cancelQuestionEdit: $("cancelQuestionEdit"),
  questionsAdminList: $("questionsAdminList"),
  userForm: $("userForm"),
  userId: $("userId"),
  userPhotoData: $("userPhotoData"),
  userFullName: $("userFullName"),
  userUsername: $("userUsername"),
  userPassword: $("userPassword"),
  userAccountActions: $("userAccountActions"),
  userNewPassword: $("userNewPassword"),
  userSetPasswordBtn: $("userSetPasswordBtn"),
  userResetLinkBtn: $("userResetLinkBtn"),
  userBlockBtn: $("userBlockBtn"),
  userDeleteBtn: $("userDeleteBtn"),
  userEmail: $("userEmail"),
  userRole: $("userRole"),
  userDiscipline: $("userDiscipline"),
  userUniversity: $("userUniversity"),
  userLocation: $("userLocation"),
  userPhoto: $("userPhoto"),
  userBio: $("userBio"),
  cancelUserEdit: $("cancelUserEdit"),
  usersAdminList: $("usersAdminList"),
  liveRoomAdminList: $("liveRoomAdminList"),
  appearanceForm: $("appearanceForm"),
  appearanceScheduleHeight: $("appearanceScheduleHeight"),
  appearanceHeroHeight: $("appearanceHeroHeight"),
  appearanceAvatarSize: $("appearanceAvatarSize"),
  appearancePanelPadding: $("appearancePanelPadding"),
  appearanceBrandAlign: $("appearanceBrandAlign"),
  resetAppearance: $("resetAppearance"),
  presentingStatus: $("presentingStatus"),
  presenterPreview: $("presenterPreview"),
  presenterPreviewText: $("presenterPreviewText"),
  presentingToggle: $("presentingToggle"),
  presenterMicToggle: $("presenterMicToggle"),
  presenterCameraToggle: $("presenterCameraToggle"),
  presenterBackground: $("presenterBackground"),
  presenterSlidesList: $("presenterSlidesList"),
  profileForm: $("profileForm"),
  profilePhotoData: $("profilePhotoData"),
  profileFullName: $("profileFullName"),
  profileUsernameInput: $("profileUsernameInput"),
  profilePasswordInput: $("profilePasswordInput"),
  profileEmail: $("profileEmail"),
  profileDiscipline: $("profileDiscipline"),
  profileUniversity: $("profileUniversity"),
  profileLocation: $("profileLocation"),
  profilePhoto: $("profilePhoto"),
  profileBio: $("profileBio"),
  thankYouForm: $("thankYouForm"),
  thankYouSession: $("thankYouSession"),
  thankYouSubject: $("thankYouSubject"),
  thankYouMessage: $("thankYouMessage"),
  thankYouList: $("thankYouList"),
  answersTable: $("answersTable"),
  toast: $("toast"),
  passkeyLoginBtn: $("passkeyLoginBtn"),
  passkeyPanel: $("passkeyPanel"),
  passkeyList: $("passkeyList"),
  passkeyAddBtn: $("passkeyAddBtn"),
  passkeyNote: $("passkeyNote"),
  installAppBtn: $("installAppBtn"),
  installHelp: $("installHelp"),
  installHelpText: $("installHelpText"),
  installHelpClose: $("installHelpClose"),
  landingBrandName: $("landingBrandName"),
  landingBrandTagline: $("landingBrandTagline"),
  landingLoginHeadline: $("landingLoginHeadline"),
  landingLoginLead: $("landingLoginLead"),
  landingHeroBadge: $("landingHeroBadge"),
  landingHeroHeadline: $("landingHeroHeadline"),
  landingMetrics: $("landingMetrics"),
  landingCards: $("landingCards"),
  landingForm: $("landingForm"),
  landingHeroImageData: $("landingHeroImageData"),
  adminLandingBrandName: $("adminLandingBrandName"),
  adminLandingBrandTagline: $("adminLandingBrandTagline"),
  adminLandingLoginHeadline: $("adminLandingLoginHeadline"),
  adminLandingLoginLead: $("adminLandingLoginLead"),
  adminLandingHeroBadge: $("adminLandingHeroBadge"),
  adminLandingHeroImage: $("adminLandingHeroImage"),
  adminLandingHeroHeadline: $("adminLandingHeroHeadline"),
  landingMetricsAdminList: $("landingMetricsAdminList"),
  landingCardsAdminList: $("landingCardsAdminList"),
  addLandingMetric: $("addLandingMetric"),
  clearLandingMetrics: $("clearLandingMetrics"),
  addLandingCard: $("addLandingCard"),
  clearLandingCards: $("clearLandingCards"),
  clearLandingHeroImage: $("clearLandingHeroImage"),
  signupForm: $("signupForm"),
  signupFullName: $("signupFullName"),
  signupUsername: $("signupUsername"),
  signupEmail: $("signupEmail"),
  signupDiscipline: $("signupDiscipline"),
  signupUniversity: $("signupUniversity"),
  signupPassword: $("signupPassword"),
  pendingNotice: $("pendingNotice"),
  pendingTitle: $("pendingTitle"),
  pendingText: $("pendingText"),
  pendingBack: $("pendingBack"),
  authCard: $("authCard"),
  landingFooterName: $("landingFooterName"),
  userStatus: $("userStatus"),
  userFormTitle: $("userFormTitle"),
  pendingUsersList: $("pendingUsersList"),
  pendingCount: $("pendingCount"),
  langSelect: $("langSelect"),
  langSelectApp: $("langSelectApp"),
  projectsTab: $("projectsTab"),
  projectsView: $("projectsView"),
  activityTab: $("activityTab"),
  activityView: $("activityView"),
  activityBadge: $("activityBadge"),
  projectsList: $("projectsList"),
  newProjectBtn: $("newProjectBtn"),
  activityPerson: $("activityPerson"),
  activityKind: $("activityKind"),
  activityExport: $("activityExport"),
  activityStats: $("activityStats"),
  activityTable: $("activityTable"),
  projectForm: $("projectForm"),
  projectId: $("projectId"),
  projectTitle: $("projectTitle"),
  projectStatus: $("projectStatus"),
  projectSummary: $("projectSummary"),
  projectLead: $("projectLead"),
  projectTeam: $("projectTeam"),
  projectProgress: $("projectProgress"),
  projectTags: $("projectTags"),
  projectLink: $("projectLink"),
  projectOrder: $("projectOrder"),
  projectNeedsHelp: $("projectNeedsHelp"),
  projectActive: $("projectActive"),
  projectHelp: $("projectHelp"),
  cancelProjectEdit: $("cancelProjectEdit"),
  projectsAdminList: $("projectsAdminList"),
  accessForm: $("accessForm"),
  autoApproveDomains: $("autoApproveDomains"),
  protectWatermark: $("protectWatermark"),
  protectBlur: $("protectBlur"),
  watermark: $("watermark"),
  protectFooter: $("protectFooter"),
  protectShield: $("protectShield"),

  updatesTab: $("updatesTab"),
  trainingTab: $("trainingTab"),
  updatesView: $("updatesView"),
  trainingView: $("trainingView"),
  updatesBadge: $("updatesBadge"),
  addAllToCalendar: $("addAllToCalendar"),
  nextSessionCard: $("nextSessionCard"),
  nextSessionTitle: $("nextSessionTitle"),
  nextSessionMeta: $("nextSessionMeta"),
  nextSessionCountdown: $("nextSessionCountdown"),
  pinnedUpdates: $("pinnedUpdates"),
  updatesList: $("updatesList"),
  trainingOverview: $("trainingOverview"),
  trainingStats: $("trainingStats"),
  trainingPrograms: $("trainingPrograms"),
  trainingDetail: $("trainingDetail"),
  trainingBack: $("trainingBack"),
  programLevel: $("programLevel"),
  programTitle: $("programTitle"),
  programSummary: $("programSummary"),
  programRing: $("programRing"),
  programPercent: $("programPercent"),
  programCertificate: $("programCertificate"),
  lessonList: $("lessonList"),
  updateForm: $("updateForm"),
  updateId: $("updateId"),
  updateTitle: $("updateTitle"),
  updateCategory: $("updateCategory"),
  updateBody: $("updateBody"),
  updateLink: $("updateLink"),
  updatePinned: $("updatePinned"),
  updateActive: $("updateActive"),
  cancelUpdateEdit: $("cancelUpdateEdit"),
  updatesAdminList: $("updatesAdminList"),
  programForm: $("programForm"),
  programId: $("programId"),
  programCoverData: $("programCoverData"),
  programTitleInput: $("programTitleInput"),
  programLevelInput: $("programLevelInput"),
  programSummaryInput: $("programSummaryInput"),
  programAudience: $("programAudience"),
  programCover: $("programCover"),
  programOrder: $("programOrder"),
  programActive: $("programActive"),
  cancelProgramEdit: $("cancelProgramEdit"),
  programsAdminList: $("programsAdminList"),
  lessonsAdmin: $("lessonsAdmin"),
  lessonsAdminTitle: $("lessonsAdminTitle"),
  closeLessonsAdmin: $("closeLessonsAdmin"),
  lessonForm: $("lessonForm"),
  lessonId: $("lessonId"),
  lessonResourceData: $("lessonResourceData"),
  lessonResourceName: $("lessonResourceName"),
  lessonTitle: $("lessonTitle"),
  lessonDuration: $("lessonDuration"),
  lessonBody: $("lessonBody"),
  lessonVideo: $("lessonVideo"),
  lessonResourceUrl: $("lessonResourceUrl"),
  lessonResourceFile: $("lessonResourceFile"),
  lessonOrder: $("lessonOrder"),
  cancelLessonEdit: $("cancelLessonEdit"),
  lessonsAdminList: $("lessonsAdminList"),
  trainingReport: $("trainingReport"),
  forgotLink: $("forgotLink"),
  forgotForm: $("forgotForm"),
  forgotEmail: $("forgotEmail"),
  resetForm: $("resetForm"),
  resetPassword: $("resetPassword"),
  resetPassword2: $("resetPassword2"),
  newUpdateBtn: $("newUpdateBtn"),
  newProgramBtn: $("newProgramBtn"),
  heroSlider: $("heroSlider"),
  heroSlides: $("heroSlides"),
  heroDots: $("heroDots"),
  heroPrev: $("heroPrev"),
  heroNext: $("heroNext"),
  lightbox: $("lightbox"),
  lightboxClose: $("lightboxClose"),
  lightboxImage: $("lightboxImage"),
  adminLandingHeroInterval: $("adminLandingHeroInterval"),
  heroImagesAdmin: $("heroImagesAdmin"),
  landingCanvas: $("landingCanvas"),
  landingBoxes: $("landingBoxes"),
  designerBar: $("designerBar"),
  dAddBox: $("dAddBox"),
  dAddMetric: $("dAddMetric"),
  dAddCard: $("dAddCard"),
  dThemeBtn: $("dThemeBtn"),
  dUndo: $("dUndo"),
  dCancel: $("dCancel"),
  dSave: $("dSave"),
  dFormat: $("dFormat"),
  dSelLabel: $("dSelLabel"),
  dFont: $("dFont"),
  dSize: $("dSize"),
  dBold: $("dBold"),
  dItalic: $("dItalic"),
  dColor: $("dColor"),
  dFill: $("dFill"),
  dNoFill: $("dNoFill"),
  dRadius: $("dRadius"),
  dFront: $("dFront"),
  dBack: $("dBack"),
  dReset: $("dReset"),
  dHide: $("dHide"),
  dTheme: $("dTheme"),
  tBg1: $("tBg1"),
  tBg2: $("tBg2"),
  tAccent: $("tAccent"),
  tFont: $("tFont"),
  tGradient: $("tGradient"),
  tReset: $("tReset"),
  appCopyright: $("appCopyright"),
  appCopyrightMobile: $("appCopyrightMobile"),
  openDesigner: $("openDesigner"),
  adminLandingCopyright: $("adminLandingCopyright")
};

let recoveryMode = /type=recovery/.test(`${window.location.hash}${window.location.search}`);
let heroIndex = 0;
let heroTimer = null;
let heroPaused = false;
const FONT_STACKS = {
  Inter: "Inter, system-ui, sans-serif",
  Montserrat: "Montserrat, system-ui, sans-serif",
  "Playfair Display": "'Playfair Display', Georgia, serif",
  Georgia: "Georgia, 'Times New Roman', serif",
  Vazirmatn: "Vazirmatn, Tahoma, sans-serif",
  "Courier New": "'Courier New', monospace"
};
const MULTILINE_KEYS = /^(heroHeadline|loginLead|card:\d+:text|copyright)$/;
const KEY_LABELS = {
  brandName: "App name", brandTagline: "Tagline", heroBadge: "Badge", heroHeadline: "Main headline",
  loginLead: "Description", loginHeadline: "Sign-in title", copyright: "Copyright"
};
const designer = {
  active: false,
  draft: null,
  undo: [],
  selected: null,
  drag: null
};
/* ------------------------------------------------------------------
   Languages
------------------------------------------------------------------ */
const LOCALES = { en: "en-US", es: "es-ES", fr: "fr-FR", fa: "fa-IR-u-ca-gregory", tr: "tr-TR" };

function detectLanguage() {
  const saved = (document.cookie.match(/(?:^|; )lang=([a-z]{2})/) || [])[1];
  if (saved && LANGS.some(lang => lang.code === saved)) return saved;
  for (const pref of navigator.languages || [navigator.language || "en"]) {
    const code = String(pref).slice(0, 2).toLowerCase();
    if (LANGS.some(lang => lang.code === code)) return code;
  }
  return "en";
}

function t(text) {
  if (currentLang === "en") return text;
  return DICT[currentLang]?.[text] || text;
}

function currentLocale() {
  return LOCALES[currentLang] || "en-US";
}

function currentDir() {
  return LANGS.find(lang => lang.code === currentLang)?.dir || "ltr";
}

function applyStaticTranslations() {
  document.querySelectorAll("[data-i18n]").forEach(el => { el.textContent = t(el.dataset.i18n); });
  document.querySelectorAll("[data-i18n-ph]").forEach(el => { el.placeholder = t(el.dataset.i18nPh); });
  document.querySelectorAll("[data-i18n-title]").forEach(el => { el.title = t(el.dataset.i18nTitle); });
  document.querySelectorAll("[data-i18n-aria]").forEach(el => { el.setAttribute("aria-label", t(el.dataset.i18nAria)); });
}

function renderLanguageMenus() {
  for (const select of [els.langSelect, els.langSelectApp]) {
    if (!select) continue;
    if (!select.options.length) {
      select.innerHTML = LANGS.map(lang => `<option value="${lang.code}">${lang.label}</option>`).join("");
      select.addEventListener("change", () => setLanguage(select.value));
    }
    select.value = currentLang;
  }
}

function setLanguage(code, { initial = false } = {}) {
  if (!LANGS.some(lang => lang.code === code)) code = "en";
  currentLang = code;
  document.cookie = `lang=${code}; path=/; max-age=31536000; SameSite=Lax`;
  document.documentElement.lang = code;
  document.documentElement.dir = currentDir();
  applyStaticTranslations();
  renderLanguageMenus();
  els.todayText.textContent = new Intl.DateTimeFormat(currentLocale(), { weekday: "long", month: "short", day: "numeric" }).format(new Date());
  if (initial) return;
  if (currentUser) renderAll();
  else if (!designer.active) renderLanding();
  const visible = [...document.querySelectorAll(".main > section")].find(section => !section.classList.contains("hidden"));
  if (visible?.id === "updatesView") renderUpdates();
  if (visible?.id === "trainingView") renderTraining();
}

const ALERT_KINDS = new Set(["screenshot_attempt", "print_attempt", "copy_attempt"]);
let lastViewLogged = "";
let activityChannel = null;
let shieldTimer = null;
let lastAlertAt = 0;
const ACTIVITY_LABELS = {
  sign_in: "Signed in",
  sign_out: "Signed out",
  view: "Opened a page",
  answers_submitted: "Submitted answers",
  lesson_completed: "Completed a lesson",
  live_question: "Asked a live question",
  hand_raise: "Asked to speak",
  project_interest: "Interested in a project",
  certificate_opened: "Opened a certificate",
  screenshot_attempt: "Screenshot attempt",
  print_attempt: "Print attempt",
  copy_attempt: "Copy attempt"
};
const PROJECT_STATUS = {
  planning: "Planning", active: "Active", analysis: "Data analysis", writing: "Writing",
  submitted: "Submitted", published: "Published", paused: "Paused"
};
const HAND_STATUS = { pending: "Waiting for approval", approved: "Approved", declined: "Declined" };
const UPDATE_LABELS = { update: "Update", reminder: "Reminder", event: "Event", training: "Training" };
const updateLabel = key => t(UPDATE_LABELS[key] || "Update");
const VIEWS = ["report", "updates", "training", "projects", "profile", "presenter", "activity", "admin"];

boot();

async function boot() {
  setLanguage(currentLang, { initial: true });

  renderLanding();
  bindEvents();
  await loadPublicLanding();
  window.setInterval(updateCountdown, 1000);

  supabase.auth.onAuthStateChange(event => {
    if (event === "PASSWORD_RECOVERY") {
      recoveryMode = true;
      showAuthPanel("reset");
    }
  });

  const { data } = await supabase.auth.getSession();
  if (recoveryMode && data.session) {
    showAuthPanel("reset");
    els.authCard.scrollIntoView({ block: "center" });
    return;
  }
  if (data.session) {
    await hydrateSession(data.session.user);
  }
}

function bindEvents() {
  els.loginForm.addEventListener("submit", signIn);
  els.passkeyLoginBtn?.addEventListener("click", signInWithFaceId);
  els.passkeyAddBtn?.addEventListener("click", addPasskey);
  els.passkeyLoginBtn?.classList.toggle("hidden", !passkeysSupported());
  els.signupForm.addEventListener("submit", signUp);
  els.pendingBack.addEventListener("click", () => setAuthTab("signin"));
  document.querySelectorAll("[data-auth-tab]").forEach(button => {
    button.addEventListener("click", () => {
      setAuthTab(button.dataset.authTab);
      els.authCard.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  });
  els.logoutBtn.addEventListener("click", signOut);
  for (const view of VIEWS) els[`${view}Tab`].addEventListener("click", () => showView(view));
  document.querySelectorAll("[data-update-filter]").forEach(button => button.addEventListener("click", () => {
    state.updateFilter = button.dataset.updateFilter;
    renderUpdates();
  }));
  els.addAllToCalendar.addEventListener("click", () => downloadIcs(upcomingSessions(), "all-sessions.ics"));
  els.schedule.addEventListener("click", event => {
    const button = event.target.closest("[data-ics]");
    if (!button) return;
    const item = state.schedule.find(entry => entry.id === button.dataset.ics);
    if (item) downloadIcs([item], "session.ics");
  });
  els.updateForm.addEventListener("submit", saveUpdate);
  els.cancelUpdateEdit.addEventListener("click", clearUpdateForm);
  els.programForm.addEventListener("submit", saveProgram);
  els.cancelProgramEdit.addEventListener("click", clearProgramForm);
  els.lessonForm.addEventListener("submit", saveLesson);
  els.cancelLessonEdit.addEventListener("click", clearLessonForm);
  els.closeLessonsAdmin.addEventListener("click", () => {
    state.adminProgramId = null;
    els.lessonsAdmin.classList.add("hidden");
  });
  els.programCover.addEventListener("change", () => uploadProgramCover());
  els.lessonResourceFile.addEventListener("change", () => uploadLessonResource());
  els.trainingBack.addEventListener("click", () => {
    state.selectedProgramId = null;
    renderTraining();
  });
  els.programCertificate.addEventListener("click", openCertificate);
  els.copyMeetingLink.addEventListener("click", copyMeetingLink);
  els.enableReminder.addEventListener("click", toggleEmailReminders);
  els.reminderForm.addEventListener("submit", saveReminderSettings);
  els.sendTestReminder.addEventListener("click", sendTestReminder);
  document.querySelector('[data-admin-section="updatesAdmin"]')?.addEventListener("click", () => loadReminderStatus());
  els.submitAnswers.addEventListener("click", submitAnswers);
  els.meetingForm.addEventListener("submit", saveMeeting);
  els.clearMeeting.addEventListener("click", clearMeeting);
  els.scheduleForm.addEventListener("submit", saveScheduleItem);
  els.cancelScheduleEdit.addEventListener("click", clearScheduleForm);
  els.personForm.addEventListener("submit", savePerson);
  els.cancelPersonEdit.addEventListener("click", clearPersonForm);
  els.questionForm.addEventListener("submit", saveQuestion);
  els.cancelQuestionEdit.addEventListener("click", clearQuestionForm);
  els.userForm.addEventListener("submit", saveProfileFromAdmin);
  els.userSetPasswordBtn?.addEventListener("click", setPasswordForUser);
  els.meetingLink.addEventListener("click", event => {
    const url = state.settings.meeting?.url || "";
    if (!isEmbeddableVideo(url)) return;
    event.preventDefault();
    openVideoRoom(url);
  });
  els.videoRoomLeave?.addEventListener("click", closeVideoRoom);
  els.videoAllowAll?.addEventListener("click", () => setEveryoneCanTalk(true));
  els.liveSlidesPrev?.addEventListener("click", () => moveSlide(-1));
  els.liveSlidesNext?.addEventListener("click", () => moveSlide(1));
  els.liveSlidesStop?.addEventListener("click", stopPresenting);
  els.liveSlidesFull?.addEventListener("click", () => {
    if (document.fullscreenElement) document.exitFullscreen?.();
    else els.liveSlides.requestFullscreen?.().catch(() => {});
  });
  document.addEventListener("keydown", event => {
    if (!isStaff() || els.liveSlides.classList.contains("hidden")) return;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || "") || document.activeElement?.isContentEditable) return;
    if (["ArrowRight", "PageDown", " "].includes(event.key)) { event.preventDefault(); moveSlide(1); }
    if (["ArrowLeft", "PageUp"].includes(event.key)) { event.preventDefault(); moveSlide(-1); }
  });
  let slidesResizeTimer = null;
  window.addEventListener("resize", () => {
    clearTimeout(slidesResizeTimer);
    slidesResizeTimer = setTimeout(renderLiveSlides, 250);
  });
  document.addEventListener("fullscreenchange", () => setTimeout(renderLiveSlides, 100));
  els.videoMuteAll?.addEventListener("click", () => setEveryoneCanTalk(false));
  els.videoRecord?.addEventListener("click", () => (recorder.media ? stopRecording() : startRecording()));
  window.addEventListener("beforeunload", event => {
    if (!recorder.media) return;
    event.preventDefault();
    event.returnValue = "";
  });
  els.videoRaiseHand?.addEventListener("click", async () => {
    const mine = state.handRaises.find(request => request.user_id === currentUser?.id && request.status === "pending");
    if (mine) return showToast(t("Your hand is raised. A host will let you speak."));
    await raiseHand();
    showToast(t("Hand raised. A host will let you speak."));
  });
  els.userResetLinkBtn?.addEventListener("click", sendResetLinkForUser);
  els.userBlockBtn?.addEventListener("click", () => toggleBlockUser(els.userId.value));
  els.userDeleteBtn?.addEventListener("click", deleteEditedUser);
  els.cancelUserEdit.addEventListener("click", clearUserForm);
  els.profileForm.addEventListener("submit", saveMyProfile);
  els.appearanceForm.addEventListener("submit", saveAppearance);
  els.resetAppearance.addEventListener("click", resetAppearance);
  els.thankYouForm.addEventListener("submit", event => {
    event.preventDefault();
    renderThankYouCards();
  });
  els.liveMessageForm.addEventListener("submit", sendLiveMessage);
  els.raiseHandBtn.addEventListener("click", raiseHand);
  els.userMicToggle.addEventListener("click", () => setLocalMedia({ mic: !localMedia.mic, camera: localMedia.camera }));
  els.userCameraToggle.addEventListener("click", () => setLocalMedia({ mic: localMedia.mic, camera: !localMedia.camera }));
  els.stopMediaBtn.addEventListener("click", () => {
    stopLocalMedia();
    renderMediaControls();
  });
  els.closeSlides.addEventListener("click", () => {
    els.slideViewerPanel.classList.add("hidden");
    els.slideFrame.removeAttribute("src");
  });
  els.presentingToggle.addEventListener("click", () => {
    presenterMode.presenting = !presenterMode.presenting;
    renderPresentingMode();
  });
  els.presenterMicToggle.addEventListener("click", () => {
    presenterMode.mic = !presenterMode.mic;
    renderPresentingMode();
  });
  els.presenterCameraToggle.addEventListener("click", () => {
    presenterMode.camera = !presenterMode.camera;
    renderPresentingMode();
  });
  els.presenterBackground.addEventListener("change", () => {
    presenterMode.background = els.presenterBackground.value;
    renderPresentingMode();
  });

  document.querySelectorAll("[data-admin-section]").forEach(button => {
    button.addEventListener("click", () => {
      document.querySelectorAll("[data-admin-section]").forEach(item => item.classList.remove("active"));
      document.querySelectorAll(".admin-section").forEach(section => section.classList.add("hidden"));
      button.classList.add("active");
      $(button.dataset.adminSection).classList.remove("hidden");
    });
  });

  els.adminLandingHeroImage.addEventListener("change", () => uploadLandingHero());
  els.personPhoto.addEventListener("change", () => uploadPersonPhoto());
  els.profilePhoto.addEventListener("change", () => uploadProfilePhoto());
  els.userPhoto.addEventListener("change", () => uploadUserPhoto());
  els.scheduleRecordingFile.addEventListener("change", () => uploadScheduleRecording());
  els.scheduleSlidesFile.addEventListener("change", () => uploadScheduleSlides());
  els.addLandingMetric.addEventListener("click", () => {
    state.settings.landing.metrics = readLandingMetricsFromAdmin();
    state.settings.landing.cards = readLandingCardsFromAdmin();
    state.settings.landing.metrics.push({ value: "New", label: "Small box" });
    renderLanding();
  });
  els.clearLandingMetrics.addEventListener("click", () => {
    state.settings.landing.metrics = [];
    renderLanding();
  });
  els.addLandingCard.addEventListener("click", () => {
    state.settings.landing.metrics = readLandingMetricsFromAdmin();
    state.settings.landing.cards = readLandingCardsFromAdmin();
    state.settings.landing.cards.push({ title: "New card", text: "Write the card text here." });
    renderLanding();
  });
  els.clearLandingCards.addEventListener("click", () => {
    state.settings.landing.cards = [];
    renderLanding();
  });
  els.landingMetricsAdminList.addEventListener("click", event => {
    const button = event.target.closest("[data-remove-landing-metric]");
    if (!button) return;
    state.settings.landing.metrics = readLandingMetricsFromAdmin();
    state.settings.landing.metrics.splice(Number(button.dataset.removeLandingMetric), 1);
    renderLanding();
  });
  els.landingCardsAdminList.addEventListener("click", event => {
    const button = event.target.closest("[data-remove-landing-card]");
    if (!button) return;
    state.settings.landing.cards = readLandingCardsFromAdmin();
    state.settings.landing.cards.splice(Number(button.dataset.removeLandingCard), 1);
    renderLanding();
  });
  els.landingForm.addEventListener("submit", saveLanding);
  els.clearLandingHeroImage.addEventListener("click", () => {
    if (window.confirm("Remove all home page pictures?")) setHeroImages([]);
  });
  els.heroImagesAdmin.addEventListener("click", event => {
    const remove = event.target.closest("[data-hero-remove]");
    const move = event.target.closest("[data-hero-move]");
    const images = [...heroImagesOf(state.settings.landing)];
    if (remove) {
      images.splice(Number(remove.dataset.heroRemove), 1);
      setHeroImages(images);
    } else if (move) {
      const from = Number(move.dataset.heroMove);
      const to = from + Number(move.dataset.dir);
      if (to < 0 || to >= images.length) return;
      [images[from], images[to]] = [images[to], images[from]];
      setHeroImages(images);
    }
  });
  els.heroPrev.addEventListener("click", event => {
    event.stopPropagation();
    showHeroSlide(heroIndex - 1);
    restartHeroTimer();
  });
  els.heroNext.addEventListener("click", event => {
    event.stopPropagation();
    showHeroSlide(heroIndex + 1);
    restartHeroTimer();
  });
  els.heroDots.addEventListener("click", event => {
    const dot = event.target.closest("[data-hero-dot]");
    if (!dot) return;
    event.stopPropagation();
    showHeroSlide(Number(dot.dataset.heroDot));
    restartHeroTimer();
  });
  els.heroSlides.addEventListener("click", event => {
    if (designer.active) return;
    const img = event.target.closest(".hero-slide")?.querySelector("img");
    if (img) openLightbox(img.src, img.alt);
  });
  els.heroSlider.addEventListener("mouseenter", () => { heroPaused = true; });
  els.heroSlider.addEventListener("mouseleave", () => { heroPaused = false; });
  els.lightbox.addEventListener("click", closeLightbox);
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && !els.lightbox.classList.contains("hidden")) closeLightbox();
  });
  bindDesigner();
  bindProtection();
  setupInstallApp();
  document.querySelectorAll("[data-project-filter]").forEach(button => button.addEventListener("click", () => {
    state.projectFilter = button.dataset.projectFilter;
    renderProjects();
  }));
  els.projectForm.addEventListener("submit", saveProject);
  els.cancelProjectEdit.addEventListener("click", clearProjectForm);
  els.newProjectBtn.addEventListener("click", () => {
    clearProjectForm();
    openAdminSection("projectsAdmin", els.projectTitle);
  });
  els.activityPerson.addEventListener("change", renderActivity);
  els.activityKind.addEventListener("change", renderActivity);
  els.activityExport.addEventListener("click", exportActivityCsv);
  els.accessForm.addEventListener("submit", saveAccessSettings);
  els.forgotLink.addEventListener("click", () => showAuthPanel("forgot"));
  els.forgotForm.addEventListener("submit", sendResetLink);
  els.resetForm.addEventListener("submit", saveNewPassword);
  els.newUpdateBtn.addEventListener("click", () => {
    clearUpdateForm();
    openAdminSection("updatesAdmin", els.updateTitle);
  });
  els.newProgramBtn.addEventListener("click", () => {
    clearProgramForm();
    openAdminSection("trainingAdmin", els.programTitleInput);
  });
  els.presenterSlidesList.addEventListener("click", presenterSlidesClick);
  els.presenterSlidesList.addEventListener("change", presenterSlidesFileChange);
}

async function signIn(event) {
  event.preventDefault();
  const identifier = els.username.value.trim();
  const password = els.password.value;
  let email = identifier;

  if (!identifier.includes("@")) {
    email = await lookupEmailForLogin(identifier, password);
    if (!email) {
      showToast(t("Invalid login credentials"));
      return;
    }
  }

  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    showToast(error.message);
    return;
  }
  await hydrateSession(data.user);
}

/* ---- Face ID / Touch ID sign-in (passkeys) ---- */
// Passkeys belong to one web address, so they work on the main address only.
const PASSKEY_HOST = "app-pink-seven-62.vercel.app";

function passkeysSupported() {
  return Boolean(window.PublicKeyCredential) && window.isSecureContext && location.hostname === PASSKEY_HOST;
}

function passkeyCancelled(error) {
  const text = `${error?.name || ""} ${error?.code || ""} ${error?.message || ""}`;
  return /NotAllowed|ABORT|cancel|timed out/i.test(text);
}

function passkeyErrorMessage(error) {
  const code = error?.code || error?.error_code || "";
  if (code === "webauthn_credential_not_found") return t("Face ID is not set up for this account on this device yet. Sign in with your password, then open My profile → Face ID sign-in.");
  if (code === "webauthn_credential_exists") return t("Face ID is already set up on this device.");
  if (code === "passkey_disabled") return t("Face ID sign-in is not turned on yet. Please contact the administrator.");
  if (code === "user_banned") return t("This account has been blocked. Please contact the administrator.");
  if (code === "too_many_passkeys") return t("You have reached the maximum number of devices. Remove an old one first.");
  if (code === "webauthn_challenge_expired") return t("That took too long. Please try again.");
  return friendlyError(error);
}

async function signInWithFaceId() {
  if (!passkeysSupported()) return;
  const { data, error } = await supabase.auth.signInWithPasskey();
  if (error) {
    if (!passkeyCancelled(error)) showToast(passkeyErrorMessage(error));
    return;
  }
  if (data?.user) await hydrateSession(data.user);
}

async function renderPasskeys() {
  if (!els.passkeyPanel) return;
  const supported = passkeysSupported();
  els.passkeyAddBtn.classList.toggle("hidden", !supported);
  els.passkeyNote.classList.toggle("hidden", supported);
  if (!supported) {
    els.passkeyNote.textContent = location.hostname === PASSKEY_HOST
      ? t("This browser does not support Face ID sign-in.")
      : `${t("Face ID sign-in works on the main address:")} https://${PASSKEY_HOST}`;
    els.passkeyList.innerHTML = "";
    return;
  }
  const { data, error } = await supabase.auth.passkey.list();
  if (error) {
    els.passkeyList.innerHTML = `<div class="hint">${escapeHtml(passkeyErrorMessage(error))}</div>`;
    return;
  }
  const keys = Array.isArray(data) ? data : data?.passkeys || [];
  els.passkeyList.innerHTML = keys.length ? keys.map(key => `<div class="editable-row"><div><strong>🔐 ${escapeHtml(key.friendly_name || t("Device"))}</strong><p class="hint">${t("Added")} ${escapeHtml(new Date(key.created_at).toLocaleDateString(currentLocale()))}${key.last_used_at ? ` · ${t("Last used")} ${escapeHtml(formatRelative(key.last_used_at))}` : ""}</p></div><div class="row-actions"><button class="btn warn small" type="button" data-remove-passkey="${escapeHtml(key.id)}">${t("Remove")}</button></div></div>`).join("")
    : `<div class="hint">${t("Not set up on any device yet.")}</div>`;
  els.passkeyList.querySelectorAll("[data-remove-passkey]").forEach(button => button.addEventListener("click", async () => {
    if (!button.dataset.armed) {
      button.dataset.armed = "1";
      button.textContent = t("Click again to remove");
      return;
    }
    const { error: removeError } = await supabase.auth.passkey.delete({ passkeyId: button.dataset.removePasskey });
    if (removeError) showToast(passkeyErrorMessage(removeError));
    else logActivity("passkey_removed", { title: "Face ID device" });
    renderPasskeys();
  }));
}

async function addPasskey() {
  if (!passkeysSupported()) return;
  els.passkeyAddBtn.disabled = true;
  const { error } = await supabase.auth.registerPasskey();
  els.passkeyAddBtn.disabled = false;
  if (error) {
    if (!passkeyCancelled(error)) showToast(passkeyErrorMessage(error));
    return;
  }
  logActivity("passkey_added", { title: "Face ID device" });
  showToast(t("Face ID is set up. Next time, tap “Sign in with Face ID”."));
  renderPasskeys();
}

async function hydrateSession(user) {
  const { data: profile, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();
  if (error || !profile) {
    await supabase.auth.signOut();
    showToast(t("Your account does not have a profile yet. Please contact the organizers."));
    return;
  }

  const status = profile.status || "approved";
  if (status !== "approved") {
    await supabase.auth.signOut();
    showPendingNotice(status);
    return;
  }

  currentUser = normalizeProfile(profile);
  els.password.value = "";
  els.username.value = "";
  els.loginView.classList.add("hidden");
  els.appView.classList.remove("hidden");
  els.adminTab.classList.toggle("hidden", currentUser.role !== "admin");
  els.newUpdateBtn.classList.toggle("hidden", currentUser.role !== "admin");
  els.newProgramBtn.classList.toggle("hidden", currentUser.role !== "admin");
  els.presenterTab.classList.toggle("hidden", currentUser.role !== "presenter");
  els.activityTab.classList.toggle("hidden", !currentUser.isOwner);
  els.newProjectBtn.classList.toggle("hidden", currentUser.role !== "admin");
  await loadSharedData();
  subscribeToSharedData();
  renderAll();
  lastViewLogged = "";
  logActivity("sign_in", {});
  if (currentUser.role === "presenter") showPresenter();
  else showReport();
}

async function signOut() {
  logActivity("sign_out", {});
  closeVideoRoom();
  stopLocalMedia();
  if (activityChannel) {
    supabase.removeChannel(activityChannel);
    activityChannel = null;
  }
  document.body.classList.remove("protected", "blur-guard");
  els.watermark.classList.add("hidden");
  els.protectFooter.classList.add("hidden");
  await supabase.auth.signOut();
  currentUser = null;
  draftAnswers = {};
  state.selectedProgramId = null;
  state.adminProgramId = null;
  els.appView.classList.add("hidden");
  els.loginView.classList.remove("hidden");
  els.password.value = "";
  els.username.value = "";
}

async function loadSharedData() {
  const [
    settingsResult,
    usersResult,
    schedulesResult,
    peopleResult,
    questionsResult,
    answersResult,
    announcementsResult,
    messagesResult,
    handRaisesResult,
    mediaResult
  ] = await Promise.all([
    supabase.from("app_settings").select("*").eq("id", true).single(),
    supabase.from("profiles").select("*").order("full_name"),
    supabase.from("schedules").select("*").order("date").order("start_time"),
    supabase.from("people").select("*").order("type").order("name"),
    supabase.from("questions").select("*").order("sort_order").order("created_at"),
    supabase.from("answers").select("*, profiles(full_name, username), questions(text)").order("submitted_at", { ascending: false }),
    supabase.from("announcements").select("*").order("created_at", { ascending: false }),
    supabase.from("live_messages").select("*, profiles(full_name, role)").order("created_at", { ascending: false }).limit(100),
    supabase.from("hand_raises").select("*, profiles(full_name)").order("created_at", { ascending: false }),
    supabase.from("media_controls").select("*")
  ]);

  for (const result of [settingsResult, usersResult, schedulesResult, peopleResult, questionsResult, answersResult, announcementsResult, messagesResult, handRaisesResult, mediaResult]) {
    if (result.error) throw result.error;
  }

  state.settings = {
    landing: normalizeLanding(settingsResult.data?.landing || defaults.landing),
    meeting: { ...defaults.meeting, ...(settingsResult.data?.meeting || {}) },
    appearance: { ...defaults.appearance, ...(settingsResult.data?.appearance || {}) },
    access: settingsResult.data?.access || {}
  };
  state.hasAccessColumn = Boolean(settingsResult.data && "access" in settingsResult.data);
  applyLandingHeroImage(state.settings.landing);
  state.users = (usersResult.data || []).map(normalizeProfile);
  state.schedule = (schedulesResult.data || []).map(normalizeSchedule);
  state.people = (peopleResult.data || []).map(normalizePerson);
  state.questions = (questionsResult.data || []).map(normalizeQuestion);
  state.answers = answersResult.data || [];
  state.questionKeys = {};
  if (isStaff()) {
    const keys = await supabase.from("question_keys").select("*");
    (keys.data || []).forEach(row => { state.questionKeys[row.question_id] = row.correct_option || ""; });
  }
  state.announcements = announcementsResult.data || [];
  state.liveMessages = messagesResult.data || [];
  state.handRaises = handRaisesResult.data || [];
  state.mediaControls = mediaResult.data || [];
  const live = await supabase.from("live_presentation").select("*").eq("id", true).maybeSingle();
  state.livePresentation = live.error ? null : live.data;
  await loadExtraData();
}

let subscribed = false;
let realtimeTimer = null;
function scheduleRealtimeRefresh() {
  // Many rows can change at once; refresh once per burst.
  window.clearTimeout(realtimeTimer);
  realtimeTimer = window.setTimeout(async () => {
    if (!currentUser) return;
    const previousIds = new Set(state.announcements.map(item => item.id));
    try {
      await loadSharedData();
    } catch (error) {
      console.warn(error);
      return;
    }
    renderAll();
    notifyNewUpdates(previousIds);
  }, 400);
}
function subscribeToSharedData() {
  if (subscribed) return;
  subscribed = true;
  supabase
    .channel("nephrorounds-shared-data")
    .on("postgres_changes", { event: "*", schema: "public", table: "app_settings" }, scheduleRealtimeRefresh)
    .on("postgres_changes", { event: "*", schema: "public", table: "schedules" }, scheduleRealtimeRefresh)
    .on("postgres_changes", { event: "*", schema: "public", table: "people" }, scheduleRealtimeRefresh)
    .on("postgres_changes", { event: "*", schema: "public", table: "questions" }, scheduleRealtimeRefresh)
    .on("postgres_changes", { event: "*", schema: "public", table: "answers" }, scheduleRealtimeRefresh)
    .on("postgres_changes", { event: "*", schema: "public", table: "announcements" }, scheduleRealtimeRefresh)
    .on("postgres_changes", { event: "*", schema: "public", table: "live_messages" }, scheduleRealtimeRefresh)
    .on("postgres_changes", { event: "*", schema: "public", table: "hand_raises" }, scheduleRealtimeRefresh)
    .on("postgres_changes", { event: "*", schema: "public", table: "media_controls" }, scheduleRealtimeRefresh)
    .on("postgres_changes", { event: "*", schema: "public", table: "training_programs" }, scheduleRealtimeRefresh)
    .on("postgres_changes", { event: "*", schema: "public", table: "training_lessons" }, scheduleRealtimeRefresh)
    .on("postgres_changes", { event: "*", schema: "public", table: "projects" }, scheduleRealtimeRefresh)
    .on("postgres_changes", { event: "*", schema: "public", table: "live_presentation" }, payload => {
      if (payload.new) {
        state.livePresentation = payload.new;
        renderLiveSlides();
      }
    })
    .subscribe();
  subscribeToActivity();
}

function renderAll() {
  applyAppearance();
  if (!designer.active) renderLanding();
  renderMeeting();
  renderReminderStatus();
  renderSchedule();
  renderPeople();
  renderQuestions();
  renderLiveSlides();
  renderVideoParticipants();
  renderLiveRoom();
  renderMediaControls();
  renderPresenterSlides();
  renderPresentingMode();
  renderUserShell();
  renderNextSession();
  renderPinnedUpdates();
  renderUpdatesBadge();
  if (!els.updatesView.classList.contains("hidden")) renderUpdates();
  if (!els.trainingView.classList.contains("hidden")) renderTraining();
  if (!els.projectsView.classList.contains("hidden")) renderProjects();
  if (!els.activityView.classList.contains("hidden")) renderActivity();
  applyProtection();
  renderAdmin();
}

function applyAppearance() {
  const appearance = { ...defaults.appearance, ...state.settings.appearance };
  document.documentElement.style.setProperty("--schedule-card-min-height", `${appearance.scheduleHeight}px`);
  document.documentElement.style.setProperty("--hero-image-height", `${appearance.heroHeight}px`);
  document.documentElement.style.setProperty("--avatar-size", `${appearance.avatarSize}px`);
  document.documentElement.style.setProperty("--panel-padding", `${appearance.panelPadding}px`);
  document.documentElement.style.setProperty("--brand-justify", getBrandJustify(appearance.brandAlign));
  els.appearanceScheduleHeight.value = appearance.scheduleHeight;
  els.appearanceHeroHeight.value = appearance.heroHeight;
  els.appearanceAvatarSize.value = appearance.avatarSize;
  els.appearancePanelPadding.value = appearance.panelPadding;
  els.appearanceBrandAlign.value = appearance.brandAlign || "left";
}

function renderLanding() {
  const landing = normalizeLanding(state.settings.landing || defaults.landing);
  state.settings.landing = landing;
  renderLandingView(landing);
  applyLandingDesign(landing);
  els.adminLandingBrandName.value = landing.brandName || "";
  els.adminLandingBrandTagline.value = landing.brandTagline || "";
  els.adminLandingLoginHeadline.value = landing.loginHeadline || "";
  els.adminLandingLoginLead.value = landing.loginLead || "";
  els.adminLandingHeroBadge.value = landing.heroBadge || "";
  els.adminLandingHeroHeadline.value = landing.heroHeadline || "";
  els.adminLandingCopyright.value = landing.copyright ?? defaultCopyright(landing);
  els.landingHeroImageData.value = landing.heroImage || "";
  renderHeroImagesAdmin(landing);
  renderLandingMetricsAdmin(landing.metrics);
  renderLandingCardsAdmin(landing.cards);
}

function renderLandingView(landing) {
  els.landingBrandName.textContent = landing.brandName || "";
  document.title = landing.brandName || "NephroRounds Studio";
  els.appShellName.textContent = landing.brandName || "NephroRounds";
  els.landingBrandTagline.textContent = landing.brandTagline || "";
  els.landingLoginHeadline.textContent = landing.loginHeadline || "";
  els.landingLoginLead.textContent = landing.loginLead || "";
  els.landingHeroBadge.textContent = landing.heroBadge || "";
  els.landingHeroHeadline.textContent = landing.heroHeadline || "";
  els.landingMetrics.innerHTML = landing.metrics.map((item, i) => `<div class="metric" data-edit-box="metric:${i}"><b data-edit-key="metric:${i}:value" dir="auto">${escapeHtml(item.value)}</b><span data-edit-key="metric:${i}:label" dir="auto">${escapeHtml(item.label)}</span></div>`).join("");
  els.landingMetrics.classList.toggle("hidden", landing.metrics.length === 0);
  els.landingCards.innerHTML = landing.cards.map((item, i) => `<div class="mini-card" data-edit-box="card:${i}"><strong data-edit-key="card:${i}:title" dir="auto">${escapeHtml(item.title)}</strong><p class="hint" data-edit-key="card:${i}:text" dir="auto">${escapeHtml(item.text)}</p></div>`).join("");
  els.landingCards.classList.toggle("hidden", landing.cards.length === 0);
  applyLandingHeroImage(landing);
}

function applyLandingHeroImage(landing) {
  renderHeroSlider(landing);
}

function renderLandingMetricsAdmin(metrics) {
  els.landingMetricsAdminList.innerHTML = metrics.length
    ? metrics.map((item, index) => `
      <article class="editable-row">
        <div class="form-grid">
          <div class="field"><label>Big text</label><input data-landing-metric-value="${index}" value="${escapeHtml(item.value)}"></div>
          <div class="field"><label>Small text</label><input data-landing-metric-label="${index}" value="${escapeHtml(item.label)}"></div>
        </div>
        <div class="row-actions"><button class="btn warn small" type="button" data-remove-landing-metric="${index}">${t("Remove")}</button></div>
      </article>`).join("")
    : `<div class="empty-state">${t("No small boxes. Click Add small box if you want one.")}</div>`;
}

function renderLandingCardsAdmin(cards) {
  els.landingCardsAdminList.innerHTML = cards.length
    ? cards.map((item, index) => `
      <article class="editable-row">
        <div class="form-grid">
          <div class="field"><label>Card title</label><input data-landing-card-title="${index}" value="${escapeHtml(item.title)}"></div>
          <div class="field"><label>Card text</label><input data-landing-card-text="${index}" value="${escapeHtml(item.text)}"></div>
        </div>
        <div class="row-actions"><button class="btn warn small" type="button" data-remove-landing-card="${index}">${t("Remove")}</button></div>
      </article>`).join("")
    : `<div class="empty-state">${t("No right-side cards. Click Add card if you want one.")}</div>`;
}

function renderMeeting() {
  const meeting = state.settings.meeting;
  els.reportHeading.textContent = meeting.reportHeading || t("Morning Report");
  els.reportSubheading.textContent = meeting.reportSubheading || "";
  els.meetingTitle.textContent = meeting.title || t("Meeting details");
  els.meetingMeta.textContent = formatMeetingTime(meeting.time);
  els.meetingNotes.textContent = meeting.notes || "";
  els.meetingLink.href = meeting.url || "#";
  els.meetingCard.classList.toggle("hidden", meeting.enabled === false);
  els.meetingLink.classList.toggle("hidden", !meeting.url);
  els.copyMeetingLink.classList.toggle("hidden", !meeting.url);
  els.adminReportHeading.value = meeting.reportHeading || "";
  els.adminReportSubheading.value = meeting.reportSubheading || "";
  els.adminMeetingTitle.value = meeting.title || "";
  els.adminMeetingTime.value = meeting.time || "";
  els.adminMeetingUrl.value = meeting.url || "";
  els.adminMeetingNotes.value = meeting.notes || "";
}

function renderReminderStatus() {
  renderReminderToggle();
  const next = getNextSession();
  const start = next ? sessionStart(next) : getMeetingStartDate();
  els.notificationTitle.textContent = t("Session reminders");
  if (!start) {
    els.notificationText.textContent = t("Reminders will be available once the next session is on the schedule.");
    return;
  }
  const minutes = Math.round((start.getTime() - Date.now()) / 60000);
  if (minutes < 0) {
    els.notificationTitle.textContent = t("Session in progress");
    els.notificationText.textContent = t("Join video to take part now.");
  } else if (minutes <= 15) {
    els.notificationTitle.textContent = t("Starting soon");
    els.notificationText.textContent = `The next session starts in about ${minutes} minutes. Join video when ready.`;
  } else {
    els.notificationText.textContent = currentUser?.emailReminders && remindersOn()
      ? t("You will get an email the day before and about 1 hour before each session. You can also add the sessions to your calendar.")
      : t("Turn on email reminders, or add the sessions to your phone or computer calendar.");
  }
}

function renderSchedule() {
  if (!state.schedule.length) {
    els.schedule.innerHTML = `<div class="empty-state">${t("No schedule items yet.")}</div>`;
    return;
  }
  els.schedule.innerHTML = state.schedule.map(item => `
    <article class="schedule-item">
      <strong>${escapeHtml(item.topic)}</strong>
      <time>${formatScheduleDate(item.date)}<br>${escapeHtml(formatTimeRange(item))}</time>
      ${notesToTasks(item.notes)}
      ${renderSlidesButton(item)}
      ${isStaff() && (isPdfSlides(item) || isPptxSlides(item)) ? `<button class="btn small" type="button" data-present-slides="${item.id}" style="margin-top: 6px;">${t("Present slides to everyone")}</button>` : ""}
      ${renderRecordingButton(item)}
      ${sessionEnd(item) && sessionEnd(item).getTime() > Date.now() ? calendarButtons(item) : ""}
    </article>`).join("");
  els.schedule.querySelectorAll("[data-view-slides]").forEach(button => {
    button.addEventListener("click", () => openSlides(button.dataset.viewSlides));
  });
  els.schedule.querySelectorAll("[data-present-slides]").forEach(button => {
    button.addEventListener("click", () => presentSlides(button.dataset.presentSlides));
  });
}

/* ---- live slides: everyone sees the slide the presenter is on ---- */
function slideSource(item) {
  return item?.slidesData || item?.slidesUrl || "";
}

function isPdfSlides(item) {
  const src = slideSource(item);
  if (!src) return false;
  if (/pdf/i.test(item.slidesType || "")) return true;
  return /\.pdf$/i.test((item.slidesName || "").trim()) || /\.pdf$/i.test(src.split(/[?#]/)[0]);
}

function isPptxSlides(item) {
  const src = slideSource(item);
  if (!src) return false;
  if (/presentationml/i.test(item.slidesType || "")) return true;
  return /\.pptx$/i.test((item.slidesName || "").trim()) || /\.pptx$/i.test(src.split(/[?#]/)[0]);
}

// PowerPoint files are drawn in the browser, one slide at a time.
let pptxModule = null;
let loadedPptx = { url: "", buffer: null, viewer: null, width: 0, count: 0 };

async function showPptxSlide(url, pageNumber, token) {
  if (!pptxModule) pptxModule = await import("pptx-preview");
  if (loadedPptx.url !== url) {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Slides download failed (${response.status})`);
    loadedPptx = { url, buffer: await response.arrayBuffer(), viewer: null, width: 0, count: 0 };
  }
  if (token !== slideRenderToken) return null;
  const fullscreen = document.fullscreenElement === els.liveSlides;
  const maxWidth = Math.max(280, els.liveSlidesStage.clientWidth);
  const maxHeight = fullscreen ? Math.max(200, els.liveSlidesStage.clientHeight) : window.innerHeight * 0.75;
  const width = Math.floor(Math.min(maxWidth, maxHeight * 16 / 9));
  const height = Math.floor(width * 9 / 16);
  const holder = els.liveSlidesPptx;
  if (!loadedPptx.viewer || loadedPptx.width !== width) {
    try { loadedPptx.viewer?.destroy(); } catch { /* already gone */ }
    holder.innerHTML = "";
    holder.style.width = `${width}px`;
    holder.style.height = `${height}px`;
    const viewer = pptxModule.init(holder, { width, height, mode: "slide" });
    await viewer.load(loadedPptx.buffer.slice(0));
    loadedPptx.viewer = viewer;
    loadedPptx.width = width;
    loadedPptx.count = viewer.slideCount;
  }
  if (token !== slideRenderToken) return null;
  const page = Math.min(Math.max(1, pageNumber), loadedPptx.count || 1);
  try { loadedPptx.viewer.removeCurrentSlide(); } catch { /* nothing shown yet */ }
  loadedPptx.viewer.renderSingleSlide(page - 1);
  return { page, count: loadedPptx.count };
}

let pdfjsLib = null;
let loadedPdf = { url: "", doc: null };
let slideRenderTask = null;
let slideRenderToken = 0;

async function loadPdf(url) {
  if (loadedPdf.url === url && loadedPdf.doc) return loadedPdf.doc;
  if (!pdfjsLib) {
    pdfjsLib = await import("pdfjs-dist");
    const worker = await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
    pdfjsLib.GlobalWorkerOptions.workerSrc = worker.default;
  }
  const doc = await pdfjsLib.getDocument({ url }).promise;
  loadedPdf = { url, doc };
  return doc;
}

async function renderLiveSlides() {
  if (!els.liveSlides || !currentUser) return;
  const live = state.livePresentation;
  const item = live?.active ? state.schedule.find(entry => entry.id === live.schedule_id) : null;
  els.liveSlides.classList.toggle("hidden", !item);
  if (!item) {
    if (document.fullscreenElement === els.liveSlides) document.exitFullscreen?.();
    return;
  }
  const staff = isStaff();
  [els.liveSlidesPrev, els.liveSlidesNext, els.liveSlidesStop].forEach(button => button.classList.toggle("hidden", !staff));
  els.liveSlidesTitle.textContent = item.topic;
  updateQuestionGate();
  const token = ++slideRenderToken;
  if (isPptxSlides(item)) {
    try {
      const shown = await showPptxSlide(slideSource(item), live.page || 1, token);
      if (!shown || token !== slideRenderToken) return;
      els.liveSlidesCanvas.classList.add("hidden");
      els.liveSlidesNote.classList.add("hidden");
      els.liveSlidesPptx.classList.remove("hidden");
      els.liveSlidesPage.textContent = `${t("Slide")} ${shown.page} / ${shown.count}`;
      els.liveSlidesPrev.disabled = shown.page <= 1;
      els.liveSlidesNext.disabled = shown.page >= shown.count;
    } catch (error) {
      console.warn(error);
      if (token !== slideRenderToken) return;
      els.liveSlidesPptx.classList.add("hidden");
      els.liveSlidesNote.classList.remove("hidden");
      els.liveSlidesNote.textContent = t("The slides could not be loaded. Check that the file was uploaded to the session.");
    }
    return;
  }
  els.liveSlidesPptx.classList.add("hidden");
  if (!isPdfSlides(item)) {
    els.liveSlidesCanvas.classList.add("hidden");
    els.liveSlidesNote.classList.remove("hidden");
    els.liveSlidesNote.textContent = t("Only PDF and PowerPoint (.pptx) slides can be shown here. For other files, use Share in the video.");
    els.liveSlidesPage.textContent = "";
    return;
  }
  try {
    const doc = await loadPdf(slideSource(item));
    if (token !== slideRenderToken) return;
    const pageNumber = Math.min(Math.max(1, live.page || 1), doc.numPages);
    const page = await doc.getPage(pageNumber);
    if (token !== slideRenderToken) return;
    const stageWidth = Math.max(280, els.liveSlidesStage.clientWidth);
    const fullscreen = document.fullscreenElement === els.liveSlides;
    const stageHeight = fullscreen ? Math.max(200, els.liveSlidesStage.clientHeight) : window.innerHeight * 0.75;
    const base = page.getViewport({ scale: 1 });
    const scale = Math.min(stageWidth / base.width, stageHeight / base.height);
    const ratio = window.devicePixelRatio || 1;
    const viewport = page.getViewport({ scale: scale * ratio });
    const canvas = els.liveSlidesCanvas;
    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);
    canvas.style.width = `${Math.floor(viewport.width / ratio)}px`;
    canvas.style.height = `${Math.floor(viewport.height / ratio)}px`;
    if (slideRenderTask) { try { slideRenderTask.cancel(); } catch { /* finished */ } }
    slideRenderTask = page.render({ canvas, canvasContext: canvas.getContext("2d"), viewport });
    await slideRenderTask.promise.catch(() => {});
    if (token !== slideRenderToken) return;
    canvas.classList.remove("hidden");
    els.liveSlidesNote.classList.add("hidden");
    els.liveSlidesPage.textContent = `${t("Slide")} ${pageNumber} / ${doc.numPages}`;
    els.liveSlidesPrev.disabled = pageNumber <= 1;
    els.liveSlidesNext.disabled = pageNumber >= doc.numPages;
  } catch (error) {
    console.warn(error);
    if (token !== slideRenderToken) return;
    els.liveSlidesCanvas.classList.add("hidden");
    els.liveSlidesNote.classList.remove("hidden");
    els.liveSlidesNote.textContent = t("The slides could not be loaded. Check that the PDF was uploaded to the session.");
  }
}

async function updateLivePresentation(changes) {
  const next = { ...(state.livePresentation || {}), ...changes, updated_by: currentUser.id, updated_at: new Date().toISOString() };
  state.livePresentation = next;
  renderLiveSlides();
  const { error } = await supabase.from("live_presentation").update({ ...changes, updated_by: currentUser.id, updated_at: next.updated_at }).eq("id", true);
  if (error) {
    if (/live_presentation/.test(error.message || "")) return showToast(t("This feature needs the latest database update. Please contact the administrator."));
    showToast(friendlyError(error));
  }
}

function presentSlides(scheduleId) {
  logActivity("present_slides", { title: state.schedule.find(item => item.id === scheduleId)?.topic || "" });
  updateLivePresentation({ schedule_id: scheduleId, page: 1, active: true });
  els.liveSlides.scrollIntoView({ behavior: "smooth", block: "start" });
}

function moveSlide(delta) {
  const live = state.livePresentation;
  if (!live?.active) return;
  const item = state.schedule.find(entry => entry.id === live.schedule_id);
  const max = (isPptxSlides(item) ? loadedPptx.count : loadedPdf.doc?.numPages) || 9999;
  const page = Math.min(Math.max(1, (live.page || 1) + delta), max);
  if (page !== live.page) updateLivePresentation({ page });
}

function stopPresenting() {
  updateLivePresentation({ active: false });
}

function renderPeople() {
  const presenters = state.people.filter(person => person.type === "presenter");
  const guests = state.people.filter(person => person.type === "guest");
  els.presenters.innerHTML = presenters.length ? presenters.map(renderPersonCard).join("") : `<div class="empty-state">${t("No presenters yet.")}</div>`;
  els.guests.innerHTML = guests.length ? guests.map(renderPersonCard).join("") : `<div class="empty-state">${t("No guests yet.")}</div>`;
}

function renderPersonCard(person) {
  return `<article class="person-card">${renderAvatar(person)}<div><h4>${escapeHtml(person.name)}</h4><div class="meta">${escapeHtml(person.role)}<br>${escapeHtml(person.institution)}${person.location ? `<br>${escapeHtml(person.location)}` : ""}</div><p class="hint">${escapeHtml(person.introduction || "")}</p></div></article>`;
}

let knownOpenQuestions = null;

function answersFor(questionId) {
  return state.answers
    .filter(answer => answer.question_id === questionId)
    .sort((a, b) => new Date(a.submitted_at) - new Date(b.submitted_at));
}

function secondsAfterOpen(question, answer) {
  if (!question.openedAt || !answer.submitted_at) return "";
  const seconds = Math.max(0, Math.round((new Date(answer.submitted_at) - new Date(question.openedAt)) / 1000));
  return seconds < 60 ? `${seconds}s` : `${Math.floor(seconds / 60)}m ${String(seconds % 60).padStart(2, "0")}s`;
}

function questionResultsHtml(question) {
  const rows = answersFor(question.id);
  const correct = state.questionKeys?.[question.id] || "";
  if (!rows.length) return `<div class="empty-state">${t("No answers yet.")}</div>`;
  return `<div class="table-wrap"><table class="table"><thead><tr><th>#</th><th>${t("Name")}</th><th>${t("Answer")}</th><th>${t("Reason")}</th><th>${t("Time")}</th></tr></thead><tbody>${rows.map((answer, index) => {
    const right = correct && answer.choice === correct;
    return `<tr${right ? ' class="correct-row"' : ""}><td>${index + 1}</td><td>${escapeHtml(answer.profiles?.full_name || answer.profiles?.username || t("Participant"))}</td><td>${escapeHtml(answer.choice)}${right ? " ✓" : ""}</td><td>${escapeHtml(answer.reason)}</td><td>${escapeHtml(secondsAfterOpen(question, answer))}<br><span class="hint">${escapeHtml(new Date(answer.submitted_at).toLocaleTimeString(currentLocale(), { hour: "numeric", minute: "2-digit", second: "2-digit" }))}</span></td></tr>`;
  }).join("")}</tbody></table></div>`;
}

const openResults = new Set();

// While a question is open, attendees in the video must answer it first: the video is
// blurred (they still hear the speaker) until they submit. Hosts are never blocked.
function updateQuestionGate() {
  const gate = document.getElementById("videoQuestionGate");
  const wrap = gate?.parentElement;
  if (!gate || !wrap) return;
  const videoOpen = !els.videoRoom.classList.contains("hidden");
  const mine = state.answers.filter(answer => answer.user_id === currentUser?.id);
  const visible = state.questions.filter(question => question.liveState === "open" || question.liveState === "closed");
  const waiting = isStaff() ? null : visible.find(question => question.liveState === "open" && !mine.some(answer => answer.question_id === question.id));
  // Live slides stay blurred too until the open question is answered.
  if (els.liveSlidesStage && els.liveSlidesGate) {
    els.liveSlidesStage.classList.toggle("gated", Boolean(waiting));
    els.liveSlidesGate.classList.toggle("hidden", !waiting);
    if (waiting && els.liveSlidesGate.dataset.qid !== waiting.id) {
      els.liveSlidesGate.dataset.qid = waiting.id;
      els.liveSlidesGate.innerHTML = `<article class="question"><strong>${visible.indexOf(waiting) + 1}. ${escapeHtml(waiting.text)}</strong><p class="hint">${t("Answer this question to see the next slides.")}</p><button class="btn" type="button" data-goto-question="${waiting.id}">${t("Answer now")}</button></article>`;
      els.liveSlidesGate.querySelector("[data-goto-question]")?.addEventListener("click", () => {
        const target = videoOpen ? gate : els.questions.querySelector(`[data-question-card="${waiting.id}"]`);
        target?.scrollIntoView({ behavior: "smooth", block: "center" });
      });
    }
    if (!waiting) els.liveSlidesGate.dataset.qid = "";
  }
  const pending = videoOpen ? waiting : null;
  if (!pending) {
    gate.classList.add("hidden");
    gate.dataset.qid = "";
    gate.innerHTML = "";
    wrap.classList.remove("gated");
    return;
  }
  wrap.classList.add("gated");
  gate.classList.remove("hidden");
  if (gate.dataset.qid === pending.id) return;
  gate.dataset.qid = pending.id;
  const number = visible.indexOf(pending) + 1;
  const draft = normalizeAnswer(draftAnswers[pending.id]);
  gate.innerHTML = `<article class="question">
    <div class="split-title"><strong>${number}. ${escapeHtml(pending.text)}</strong><span class="pill live-pill">● ${t("Live — answer now")}</span></div>
    <p class="hint">${t("Answer to continue watching. You can still hear the speaker.")}</p>
    <div class="options">${pending.options.map(option => `<button class="option ${draft.choice === option ? "selected" : ""}" type="button" data-gate-option="${escapeHtml(option)}">${escapeHtml(option)}</button>`).join("")}</div>
    <div class="reason-box"><label for="gate-reason">${t("Reason for your choice")}</label><textarea id="gate-reason" data-gate-reason="${pending.id}" placeholder="${t("Briefly explain why you selected this answer.")}">${escapeHtml(draft.reason || "")}</textarea></div>
    <button class="btn" type="button" data-gate-submit="${pending.id}" style="margin-top: 10px;">${t("Submit this answer")}</button>
    <p class="hint">${t("Once submitted, your answer cannot be changed.")}</p>
  </article>`;
  gate.querySelectorAll("[data-gate-option]").forEach(button => button.addEventListener("click", () => {
    draftAnswers[pending.id] = { ...normalizeAnswer(draftAnswers[pending.id]), choice: button.dataset.gateOption };
    gate.querySelectorAll("[data-gate-option]").forEach(other => other.classList.toggle("selected", other === button));
  }));
  gate.querySelector("[data-gate-reason]")?.addEventListener("input", event => {
    draftAnswers[pending.id] = { ...normalizeAnswer(draftAnswers[pending.id]), reason: event.target.value };
  });
  gate.querySelector("[data-gate-submit]")?.addEventListener("click", event => submitOneAnswer(pending.id, event.currentTarget));
}

function renderQuestions() {
  els.questions.innerHTML = "";
  els.submitAnswers.classList.add("hidden");
  const staff = isStaff();
  const visible = state.questions.filter(question => staff || question.liveState === "open" || question.liveState === "closed");
  const mine = state.answers.filter(answer => answer.user_id === currentUser?.id);
  const answeredAll = visible.length > 0 && visible.every(question => question.liveState !== "open" || mine.some(answer => answer.question_id === question.id));
  els.lockedLabel.classList.toggle("hidden", staff || !mine.length || !answeredAll);

  // Tell people when a new question opens
  const openNow = new Set(state.questions.filter(question => question.liveState === "open").map(question => question.id));
  if (knownOpenQuestions && !staff) {
    const fresh = state.questions.find(question => openNow.has(question.id) && !knownOpenQuestions.has(question.id));
    if (fresh) {
      const number = visible.indexOf(fresh) + 1;
      showToast(`${t("New question is open:")} ${number}. ${fresh.text.slice(0, 80)}`);
      requestAnimationFrame(() => els.questions.querySelector(`[data-question-card="${fresh.id}"]`)?.scrollIntoView({ behavior: "smooth", block: "center" }));
    }
  }
  knownOpenQuestions = openNow;

  if (!visible.length) {
    els.questions.innerHTML = `<div class="empty-state">${t("Questions will appear here when the presenter opens them.")}</div>`;
    updateQuestionGate();
    return;
  }
  visible.forEach((question, index) => {
    const saved = mine.find(answer => answer.question_id === question.id);
    const isOpen = question.liveState === "open";
    const answer = saved ? { choice: saved.choice, reason: saved.reason } : normalizeAnswer(draftAnswers[question.id]);
    const canAnswer = isOpen && !saved && !staff;
    const count = staff ? answersFor(question.id).length : 0;
    const statePill = question.liveState === "open"
      ? `<span class="pill live-pill">● ${t("Live — answer now")}</span>`
      : question.liveState === "closed" ? `<span class="pill">${t("Closed")}</span>` : `<span class="pill">${t("Not opened yet")}</span>`;
    const node = document.createElement("article");
    node.className = `question${isOpen ? " question-live" : ""}`;
    node.dataset.questionCard = question.id;
    const staffBar = staff ? `<div class="question-controls">
        ${question.liveState !== "open" ? `<button class="btn small" type="button" data-q-state="open" data-q-id="${question.id}">${question.liveState === "closed" ? t("Reopen") : t("Open for everyone")}</button>` : `<button class="btn warn small" type="button" data-q-state="closed" data-q-id="${question.id}">${t("Close answers")}</button>`}
        ${question.liveState === "closed" ? `<button class="btn secondary small" type="button" data-q-state="draft" data-q-id="${question.id}">${t("Hide again")}</button>` : ""}
        <button class="btn secondary small" type="button" data-q-results="${question.id}">${t("Answers")} (${count})</button>
        ${state.questionKeys?.[question.id] ? `<span class="hint">${t("Correct answer:")} ${escapeHtml(state.questionKeys[question.id])}</span>` : ""}
      </div>${openResults.has(question.id) ? questionResultsHtml(question) : ""}` : "";
    let body;
    if (canAnswer) {
      body = `<div class="options">${question.options.map(option => `<button class="option ${answer.choice === option ? "selected" : ""}" type="button" data-question="${question.id}" data-option="${escapeHtml(option)}">${escapeHtml(option)}</button>`).join("")}</div>
        <div class="reason-box"><label for="reason-${question.id}">${t("Reason for your choice")}</label><textarea id="reason-${question.id}" data-reason-question="${question.id}" placeholder="${t("Briefly explain why you selected this answer.")}">${escapeHtml(answer.reason || "")}</textarea></div>
        <button class="btn" type="button" data-submit-question="${question.id}" style="margin-top: 10px;">${t("Submit this answer")}</button>
        <p class="hint">${t("Once submitted, your answer cannot be changed.")}</p>`;
    } else if (saved) {
      body = `<div class="options">${question.options.map(option => `<button class="option ${saved.choice === option ? "selected" : ""}" type="button" disabled>${escapeHtml(option)}</button>`).join("")}</div>
        <div class="reason-box"><label>${t("Reason for your choice")}</label><div class="locked-reason">${escapeHtml(saved.reason || t("No reason provided"))}</div></div>
        <p class="hint">🔒 ${t("Submitted and locked")} · ${escapeHtml(new Date(saved.submitted_at).toLocaleTimeString(currentLocale(), { hour: "numeric", minute: "2-digit", second: "2-digit" }))}</p>`;
    } else {
      body = `<div class="options">${question.options.map(option => `<button class="option" type="button" disabled>${escapeHtml(option)}</button>`).join("")}</div>
        ${!staff && question.liveState === "closed" ? `<p class="hint">${t("This question is closed. No answer was submitted.")}</p>` : ""}`;
    }
    node.innerHTML = `<div class="split-title"><strong>${index + 1}. ${escapeHtml(question.text)}</strong>${statePill}</div>${body}${staffBar}`;
    els.questions.append(node);
  });
  els.questions.querySelectorAll(".option:not([disabled])").forEach(button => {
    button.addEventListener("click", () => {
      const existing = normalizeAnswer(draftAnswers[button.dataset.question]);
      draftAnswers[button.dataset.question] = { ...existing, choice: button.dataset.option };
      els.questions.querySelectorAll(`.option[data-question="${button.dataset.question}"]`).forEach(other => other.classList.toggle("selected", other === button));
    });
  });
  els.questions.querySelectorAll("[data-reason-question]").forEach(textarea => {
    textarea.addEventListener("input", () => {
      const existing = normalizeAnswer(draftAnswers[textarea.dataset.reasonQuestion]);
      draftAnswers[textarea.dataset.reasonQuestion] = { ...existing, reason: textarea.value };
    });
  });
  els.questions.querySelectorAll("[data-submit-question]").forEach(button => button.addEventListener("click", () => submitOneAnswer(button.dataset.submitQuestion, button)));
  els.questions.querySelectorAll("[data-q-state]").forEach(button => button.addEventListener("click", () => setQuestionState(button.dataset.qId, button.dataset.qState)));
  els.questions.querySelectorAll("[data-q-results]").forEach(button => button.addEventListener("click", () => {
    const id = button.dataset.qResults;
    if (openResults.has(id)) openResults.delete(id); else openResults.add(id);
    renderQuestions();
  }));
  updateQuestionGate();
}

async function setQuestionState(id, liveState) {
  const { error } = await supabase.rpc("set_question_live_state", { qid: id, new_state: liveState });
  if (error) {
    if (/set_question_live_state/.test(error.message || "")) return showToast(t("This feature needs the latest database update. Please contact the administrator."));
    return showToast(friendlyError(error));
  }
  logActivity("question_" + liveState, { title: state.questions.find(question => question.id === id)?.text?.slice(0, 120) || "" });
  await loadSharedData();
  renderAll();
}

async function submitOneAnswer(questionId, button) {
  if (!currentUser) return;
  const answer = normalizeAnswer(draftAnswers[questionId]);
  const reasonBox = document.querySelector(`#videoQuestionGate [data-gate-reason="${questionId}"]`) || els.questions.querySelector(`[data-reason-question="${questionId}"]`);
  if (reasonBox) answer.reason = reasonBox.value;
  if (!answer.choice) return showToast(t("Choose an answer first."));
  if (!answer.reason.trim()) return showToast(t("Please write a short reason for your answer."));
  button.disabled = true;
  const { error } = await supabase.from("answers").insert({ user_id: currentUser.id, question_id: questionId, choice: answer.choice, reason: answer.reason.trim() });
  if (error) {
    button.disabled = false;
    if (/duplicate|unique/i.test(error.message)) return showToast(t("You already answered this question."));
    if (/row-level security/i.test(error.message)) return showToast(t("This question is closed."));
    return showToast(friendlyError(error));
  }
  logActivity("answer_submitted", { title: state.questions.find(question => question.id === questionId)?.text?.slice(0, 120) || "" });
  delete draftAnswers[questionId];
  await loadSharedData();
  renderAll();
  showToast(t("Answer submitted and locked."));
}

function renderLiveRoom() {
  els.liveMessages.innerHTML = state.liveMessages.length
    ? state.liveMessages.map(message => `<article class="chat-message"><strong>${escapeHtml(message.profiles?.full_name || t("Participant"))} <span class="hint">| ${escapeHtml(formatDate(message.created_at))}</span></strong><div>${escapeHtml(message.body)}</div></article>`).join("")
    : `<div class="empty-state">${t("No live questions yet.")}</div>`;
  const request = state.handRaises.find(item => item.user_id === currentUser?.id);
  if (!request) {
    els.handRaiseStatus.textContent = t("No request");
    els.raiseHandBtn.disabled = false;
    els.raiseHandBtn.textContent = t("Request to speak");
  } else if (request.status === "pending") {
    els.handRaiseStatus.textContent = t("Waiting for approval");
    els.raiseHandBtn.disabled = true;
    els.raiseHandBtn.textContent = t("Request pending");
  } else {
    els.handRaiseStatus.textContent = request.status === "approved" ? t("Approved to speak") : t("Request declined");
    els.raiseHandBtn.disabled = false;
    els.raiseHandBtn.textContent = t("Request again");
  }
}

function renderMediaControls() {
  if (!currentUser) return;
  const controls = getMediaControl(currentUser.id);
  const micBlocked = controls.mic_allowed === false;
  const cameraBlocked = controls.camera_allowed === false;
  if (micBlocked && localMedia.mic) stopLocalMedia({ micOnly: true });
  if (cameraBlocked && localMedia.camera) stopLocalMedia({ cameraOnly: true });
  els.userMicToggle.disabled = micBlocked;
  els.userCameraToggle.disabled = cameraBlocked;
  els.userMicToggle.textContent = micBlocked ? t("Mic muted by admin") : localMedia.mic ? t("Turn mic off") : t("Turn mic on");
  els.userCameraToggle.textContent = cameraBlocked ? t("Camera blocked by admin") : localMedia.camera ? t("Turn camera off") : t("Turn camera on");
  els.mediaAccessLabel.textContent = micBlocked || cameraBlocked ? t("Admin controlled") : t("Ready");
  els.mediaStatus.textContent = localMedia.status.split(" | ").map(part => t(part)).join(" | ");
  els.localMediaPreview.classList.toggle("hidden", !localMedia.camera);
}

function renderPresenterSlides() {
  if (!currentUser || currentUser.role !== "presenter") return;
  if (!state.schedule.length) {
    els.presenterSlidesList.innerHTML = `<div class="empty-state">${t("No sessions have been scheduled yet.")}</div>`;
    return;
  }
  els.presenterSlidesList.innerHTML = state.schedule.map(item => `
    <article class="editable-row">
      <div>
        <strong>${escapeHtml(item.topic)}</strong>
        <p class="hint">${formatScheduleDate(item.date)} | ${escapeHtml(formatTimeRange(item))}<br>${item.slidesUrl || item.slidesData ? "Slides attached" : "No slides attached yet"}</p>
        <div class="form-grid" style="margin-top: 10px;">
          <div class="field"><label>Slides link</label><input data-presenter-slide-url="${item.id}" type="url" value="${escapeHtml(item.slidesUrl || "")}" placeholder="PDF, Google Drive, OneDrive, Box..."></div>
          <div class="field"><label>Upload slides</label><input data-presenter-slide-file="${item.id}" type="file" accept=".pdf,.ppt,.pptx,application/pdf,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation"></div>
        </div>
      </div>
      <div class="row-actions">
        <button class="btn secondary small" type="button" data-presenter-save-slides="${item.id}">Save link</button>
        ${item.slidesUrl || item.slidesData ? `<button class="btn small" type="button" data-view-slides="${item.id}">View slides</button>` : ""}
      </div>
    </article>`).join("");
  els.presenterSlidesList.querySelectorAll("[data-view-slides]").forEach(button => {
    button.addEventListener("click", () => {
      showReport();
      openSlides(button.dataset.viewSlides);
    });
  });
}

function renderPresentingMode() {
  if (!els.presentingStatus) return;
  els.presentingStatus.textContent = presenterMode.presenting ? t("Live presenting") : t("Not presenting");
  els.presentingToggle.textContent = presenterMode.presenting ? t("Stop presenting") : t("Start presenting");
  els.presenterMicToggle.textContent = presenterMode.mic ? t("Mic on") : t("Mic off");
  els.presenterCameraToggle.textContent = presenterMode.camera ? t("Camera on") : t("Camera off");
  els.presenterBackground.value = presenterMode.background;
  els.presenterPreview.classList.toggle("blur-bg", presenterMode.background === "blur");
  els.presenterPreview.classList.toggle("kidney-bg", presenterMode.background === "kidney");
  els.presenterPreview.classList.toggle("conference-bg", presenterMode.background === "conference");
  els.presenterPreviewText.textContent = presenterMode.camera ? `${currentUser?.name || t("Presenter")} camera preview` : t("Camera preview off");
}

// Presenters write their own questions on the My presentation page, using the same form.
function placeQuestionEditor() {
  const section = document.getElementById("questionsAdmin");
  const slot = document.getElementById("presenterQuestionsSlot");
  if (!section || !slot) return;
  if (currentUser?.role === "presenter" && section.parentElement !== slot) {
    slot.append(section);
    section.classList.remove("hidden", "admin-section");
  }
}

function renderAdmin() {
  if (currentUser?.role === "presenter") {
    placeQuestionEditor();
    renderQuestionsAdmin();
    return;
  }
  if (!currentUser || currentUser.role !== "admin") return;
  renderScheduleAdmin();
  renderPeopleAdmin();
  renderQuestionsAdmin();
  renderUsersAdmin();
  renderLiveRoomAdmin();
  renderThankYouAdmin();
  renderAnswers();
  renderUpdatesAdmin();
  renderTrainingAdmin();
  renderProjectsAdmin();
  renderAccessSettings();
  renderReminderSettings();
}

function renderUserShell() {
  if (!currentUser) return;
  els.profileName.textContent = currentUser.name;
  els.profileRole.textContent = [getRoleLabel(currentUser.role), currentUser.discipline, currentUser.university].filter(Boolean).join(" | ");
}

function renderProfile() {
  if (!currentUser) return;
  els.profileFullName.value = currentUser.name || "";
  els.profileUsernameInput.value = currentUser.username || "";
  els.profilePasswordInput.value = "";
  els.profileEmail.value = currentUser.email || "";
  els.profileDiscipline.value = currentUser.discipline || "";
  els.profileUniversity.value = currentUser.university || "";
  els.profileLocation.value = currentUser.location || "";
  els.profileBio.value = currentUser.bio || "";
  els.profilePhotoData.value = currentUser.photo || "";
  els.profilePhoto.value = "";
}

function renderScheduleAdmin() {
  els.scheduleAdminList.innerHTML = state.schedule.length ? state.schedule.map(item => `
    <article class="editable-row"><div><strong>${escapeHtml(item.topic)}</strong><p class="hint">${formatScheduleDate(item.date)} | ${escapeHtml(formatTimeRange(item))}<br>${escapeHtml(item.notes || "")}${item.slidesUrl || item.slidesData ? "<br>Slides attached" : ""}${item.recordingUrl || item.recordingData ? "<br>Recording attached" : ""}</p></div><div class="row-actions"><button class="btn secondary small" type="button" data-edit-schedule="${item.id}">${t("Edit")}</button><button class="btn warn small" type="button" data-remove-schedule="${item.id}">${t("Remove")}</button></div></article>`).join("") : `<div class="empty-state">${t("No schedule items yet.")}</div>`;
  els.scheduleAdminList.querySelectorAll("[data-edit-schedule]").forEach(button => button.addEventListener("click", () => editSchedule(button.dataset.editSchedule)));
  els.scheduleAdminList.querySelectorAll("[data-remove-schedule]").forEach(button => button.addEventListener("click", () => deleteRow("schedules", button.dataset.removeSchedule)));
}

function renderPeopleAdmin() {
  els.peopleAdminList.innerHTML = state.people.length ? state.people.map(person => `
    <article class="editable-row"><div class="person-card" style="border: 0; padding: 0; background: transparent;">${renderAvatar(person)}<div><strong>${escapeHtml(person.name)}</strong><p class="hint">${escapeHtml(person.type)} | ${escapeHtml(person.role)}<br>${escapeHtml(person.institution)}${person.location ? ` | ${escapeHtml(person.location)}` : ""}<br>${escapeHtml(person.introduction || "")}</p></div></div><div class="row-actions"><button class="btn secondary small" type="button" data-edit-person="${person.id}">${t("Edit")}</button><button class="btn warn small" type="button" data-remove-person="${person.id}">${t("Remove")}</button></div></article>`).join("") : `<div class="empty-state">${t("No people yet.")}</div>`;
  els.peopleAdminList.querySelectorAll("[data-edit-person]").forEach(button => button.addEventListener("click", () => editPerson(button.dataset.editPerson)));
  els.peopleAdminList.querySelectorAll("[data-remove-person]").forEach(button => button.addEventListener("click", () => deleteRow("people", button.dataset.removePerson)));
}

function renderQuestionsAdmin() {
  els.questionsAdminList.innerHTML = state.questions.length ? state.questions.map(question => `
    <article class="editable-row"><div><strong>${escapeHtml(question.text)}</strong><p class="hint">${question.options.map(escapeHtml).join(", ")}${state.questionKeys?.[question.id] ? ` · ${t("Correct answer:")} ${escapeHtml(state.questionKeys[question.id])}` : ""}<br>${t(question.liveState === "open" ? "Live — answer now" : question.liveState === "closed" ? "Closed" : "Not opened yet")} · ${t("Answers")}: ${answersFor(question.id).length}</p></div><div class="row-actions">${question.liveState === "open" ? `<button class="btn warn small" type="button" data-admin-q-state="closed" data-q-id="${question.id}">${t("Close answers")}</button>` : `<button class="btn small" type="button" data-admin-q-state="open" data-q-id="${question.id}">${question.liveState === "closed" ? t("Reopen") : t("Open for everyone")}</button>`}${canEditQuestion(question) ? `<button class="btn secondary small" type="button" data-edit-question="${question.id}">${t("Edit")}</button><button class="btn warn small" type="button" data-remove-question="${question.id}">${t("Remove")}</button>` : ""}</div></article>`).join("") : `<div class="empty-state">${t("No questions yet.")}</div>`;
  els.questionsAdminList.querySelectorAll("[data-edit-question]").forEach(button => button.addEventListener("click", () => editQuestion(button.dataset.editQuestion)));
  els.questionsAdminList.querySelectorAll("[data-remove-question]").forEach(button => button.addEventListener("click", () => deleteRow("questions", button.dataset.removeQuestion)));
  els.questionsAdminList.querySelectorAll("[data-admin-q-state]").forEach(button => button.addEventListener("click", () => setQuestionState(button.dataset.qId, button.dataset.adminQState)));
}

function renderUsersAdmin() {
  const pending = state.users.filter(user => user.status === "pending");
  els.pendingCount.textContent = String(pending.length);
  els.pendingUsersList.innerHTML = pending.length ? pending.map(user => `
    <article class="editable-row"><div class="person-card" style="border: 0; padding: 0; background: transparent;">${renderAvatar(user)}<div><strong>${escapeHtml(user.name)}</strong><p class="hint">Username: ${escapeHtml(user.username)}<br>Email: ${escapeHtml(user.email || "No email")}<br>${escapeHtml(user.discipline || "")}${user.university ? ` | ${escapeHtml(user.university)}` : ""}</p></div></div><div class="row-actions">
      <select data-approve-role="${user.id}" aria-label="${t("Access level")}"><option value="user">${t("Clinician / attendee")}</option><option value="presenter">${t("Presenter / speaker")}</option>${currentUser?.isOwner ? `<option value="admin">${t("Admin / panelist")}</option>` : ""}</select>
      <button class="btn small" type="button" data-approve-user="${user.id}">${t("Approve")}</button>
      <button class="btn warn small" type="button" data-reject-user="${user.id}">${t("Reject")}</button>
    </div></article>`).join("") : `<div class="empty-state">${t("No one is waiting for approval.")}</div>`;
  els.pendingUsersList.querySelectorAll("[data-approve-user]").forEach(button => button.addEventListener("click", () => {
    const role = els.pendingUsersList.querySelector(`[data-approve-role="${button.dataset.approveUser}"]`)?.value || "user";
    setUserAccess(button.dataset.approveUser, "approved", role);
  }));
  els.pendingUsersList.querySelectorAll("[data-reject-user]").forEach(button => button.addEventListener("click", () => setUserAccess(button.dataset.rejectUser, "rejected")));

  const others = state.users.filter(user => user.status !== "pending");
  els.usersAdminList.innerHTML = others.length ? others.map(user => `
    <article class="editable-row"><div class="person-card" style="border: 0; padding: 0; background: transparent;">${renderAvatar(user)}<div><strong>${escapeHtml(user.name)}</strong><p class="hint">Username: ${escapeHtml(user.username)}<br>Email: ${escapeHtml(user.email || "No email")}<br>Access: ${escapeHtml(getRoleLabel(user.role))}${user.isOwner ? ` · ${t("Owner")}` : ""}${user.status === "rejected" ? ` <span class="tag">${t("Blocked")}</span>` : ""}<br>${escapeHtml(user.discipline || "")}${user.university ? ` | ${escapeHtml(user.university)}` : ""}</p></div></div><div class="row-actions">${canManageUser(user)
      ? `<button class="btn secondary small" type="button" data-edit-user="${user.id}">${t("Edit / password")}</button><button class="btn ${user.status === "rejected" ? "secondary" : "warn"} small" type="button" data-block-user="${user.id}">${user.status === "rejected" ? t("Unblock") : t("Block")}</button>`
      : user.id === currentUser?.id ? `<span class="hint">${t("This is you")}</span>` : `<span class="hint">${t("Only the owner can change admins")}</span>`}</div></article>`).join("") : `<div class="empty-state">${t("No users yet.")}</div>`;
  els.usersAdminList.querySelectorAll("[data-edit-user]").forEach(button => button.addEventListener("click", () => editUser(button.dataset.editUser)));
  els.usersAdminList.querySelectorAll("[data-block-user]").forEach(button => button.addEventListener("click", () => toggleBlockUser(button.dataset.blockUser)));
}

// Owner manages everyone; other admins manage only attendees and presenters.
function canManageUser(user) {
  if (!user || !currentUser || user.id === currentUser.id) return false;
  if (currentUser.isOwner) return true;
  return currentUser.role === "admin" && user.role !== "admin" && !user.isOwner;
}

async function toggleBlockUser(id) {
  const user = state.users.find(entry => entry.id === id);
  if (!canManageUser(user)) return showToast(t("You do not have permission to do that."));
  const status = user.status === "rejected" ? "approved" : "rejected";
  const { data, error } = await supabase.from("profiles").update({ status }).eq("id", id).select("id");
  if (error || !data?.length) return showToast(error ? friendlyError(error) : t("You do not have permission to do that."));
  if (els.userId.value === id) els.userStatus.value = status;
  await loadSharedData();
  renderAll();
  showToast(status === "rejected" ? t("Account blocked. This person can no longer sign in.") : t("Account unblocked."));
}

async function setPasswordForUser() {
  const id = els.userId.value;
  const password = els.userNewPassword.value;
  if (!id) return;
  if (password.length < 8) return showToast(t("The new password must be at least 8 characters."));
  const { error } = await supabase.rpc("admin_set_password", { target: id, new_password: password });
  if (error) return showToast(friendlyError(error));
  els.userNewPassword.value = "";
  showToast(t("New password saved. Give it to the person privately; they can change it later."));
}

async function sendResetLinkForUser() {
  const user = state.users.find(entry => entry.id === els.userId.value);
  if (!user?.email) return showToast(t("This person has no email address."));
  const { error } = await supabase.auth.resetPasswordForEmail(user.email, { redirectTo: `${window.location.origin}/` });
  if (error) return showToast(friendlyError(error));
  showToast(`${t("Password reset link sent to")} ${user.email}`);
}

let deleteArmedFor = "";
async function deleteEditedUser() {
  const id = els.userId.value;
  const user = state.users.find(entry => entry.id === id);
  if (!canManageUser(user)) return showToast(t("You do not have permission to do that."));
  if (deleteArmedFor !== id) {
    deleteArmedFor = id;
    els.userDeleteBtn.textContent = t("Click again to delete for good");
    setTimeout(() => {
      if (deleteArmedFor === id) {
        deleteArmedFor = "";
        els.userDeleteBtn.textContent = t("Delete account");
      }
    }, 6000);
    return;
  }
  deleteArmedFor = "";
  els.userDeleteBtn.textContent = t("Delete account");
  const { error } = await supabase.rpc("admin_delete_user", { target: id });
  if (error) return showToast(friendlyError(error));
  clearUserForm();
  await loadSharedData();
  renderAll();
  showToast(`${t("Account deleted:")} ${user.name}`);
}

async function setUserAccess(id, status, role) {
  if (id === currentUser?.id) return showToast(t("You cannot change your own access."));
  const payload = { status };
  if (role) payload.role = role;
  const { error } = await supabase.from("profiles").update(payload).eq("id", id);
  if (error) return showToast(error.message);
  await loadSharedData();
  renderAll();
  showToast(status === "approved" ? t("Account approved.") : t("Account rejected."));
}

function renderLiveRoomAdmin() {
  const mediaUsers = state.users.filter(user => user.role !== "admin");
  els.liveRoomAdminList.innerHTML = `
    <article class="editable-row"><div><strong>Hand-raise requests</strong><p class="hint">${state.handRaises.filter(item => item.status === "pending").length} waiting for approval</p></div><button class="btn secondary small" type="button" data-clear-live-room="all">${t("Clear live room")}</button></article>
    ${state.handRaises.length ? state.handRaises.map(request => `<article class="editable-row"><div><strong>${escapeHtml(request.profiles?.full_name || t("Participant"))}</strong><p class="hint">${t("Status")}: ${escapeHtml(t(HAND_STATUS[request.status] || request.status))} | ${escapeHtml(formatDate(request.created_at))}</p></div><div class="row-actions"><button class="btn secondary small" type="button" data-hand-raise="${request.id}" data-hand-status="approved">${t("Approve")}</button><button class="btn warn small" type="button" data-hand-raise="${request.id}" data-hand-status="declined">${t("Decline")}</button></div></article>`).join("") : `<div class="empty-state">${t("No hand-raise requests yet.")}</div>`}
    <article class="editable-row"><div><strong>Live questions</strong><p class="hint">${state.liveMessages.length} question${state.liveMessages.length === 1 ? "" : "s"} received</p></div></article>
    ${state.liveMessages.length ? state.liveMessages.map(message => `<article class="chat-message"><strong>${escapeHtml(message.profiles?.full_name || t("Participant"))} <span class="hint">| ${escapeHtml(formatDate(message.created_at))}</span></strong><div>${escapeHtml(message.body)}</div></article>`).join("") : `<div class="empty-state">${t("No live questions yet.")}</div>`}
    <article class="editable-row"><div><strong>Participant audio/video permissions</strong><p class="hint">Allow, mute, or block camera for participants and presenters.</p></div></article>
    ${mediaUsers.map(user => {
      const controls = getMediaControl(user.id);
      return `<article class="editable-row"><div><strong>${escapeHtml(user.name)}</strong><p class="hint">${escapeHtml(getRoleLabel(user.role))}<br>Mic: ${controls.mic_allowed === false ? "Muted by admin" : "Allowed"} | Camera: ${controls.camera_allowed === false ? "Blocked by admin" : "Allowed"}</p></div><div class="row-actions"><button class="btn secondary small" type="button" data-media-user="${user.id}" data-media-control="mic">${controls.mic_allowed === false ? "Allow mic" : "Mute mic"}</button><button class="btn secondary small" type="button" data-media-user="${user.id}" data-media-control="camera">${controls.camera_allowed === false ? "Allow camera" : "Block camera"}</button></div></article>`;
    }).join("")}`;
  els.liveRoomAdminList.querySelectorAll("[data-hand-raise]").forEach(button => button.addEventListener("click", () => updateHandRaise(button.dataset.handRaise, button.dataset.handStatus)));
  els.liveRoomAdminList.querySelectorAll("[data-media-user]").forEach(button => button.addEventListener("click", () => toggleMediaPermission(button.dataset.mediaUser, button.dataset.mediaControl)));
  els.liveRoomAdminList.querySelectorAll("[data-clear-live-room]").forEach(button => button.addEventListener("click", clearLiveRoom));
}

function renderThankYouAdmin() {
  const currentValue = els.thankYouSession.value;
  els.thankYouSession.innerHTML = state.schedule.length ? state.schedule.map(item => `<option value="${item.id}">${escapeHtml(item.topic)} - ${formatScheduleDate(item.date)}</option>`).join("") : `<option value="">No sessions yet</option>`;
  if (currentValue && state.schedule.some(item => item.id === currentValue)) els.thankYouSession.value = currentValue;
  if (!els.thankYouList.innerHTML.trim()) renderThankYouCards();
}

function renderThankYouCards() {
  const session = state.schedule.find(item => item.id === els.thankYouSession.value) || state.schedule[0];
  if (!session) {
    els.thankYouList.innerHTML = `<div class="empty-state">${t("Add a schedule item before generating thank-you cards.")}</div>`;
    return;
  }
  const recipients = state.users.filter(user => user.role !== "admin");
  els.thankYouList.innerHTML = recipients.map(user => {
    const body = buildThankYouBody(user, session);
    const mailto = user.email ? `mailto:${encodeURIComponent(user.email)}?subject=${encodeURIComponent(els.thankYouSubject.value)}&body=${encodeURIComponent(body)}` : "";
    return `<article class="editable-row"><div><strong>${escapeHtml(user.name)}</strong><p class="hint">${escapeHtml(user.email || "No email saved")}<br>${escapeHtml(body)}</p></div><div class="row-actions">${mailto ? `<a class="btn secondary small" href="${mailto}">Open email</a>` : `<span class="pill">Add email first</span>`}</div></article>`;
  }).join("");
}

function renderAnswers() {
  const asked = state.questions.filter(question => question.liveState !== "draft" || answersFor(question.id).length);
  if (!asked.length) {
    els.answersTable.innerHTML = `<div class="empty-state">${t("No responses submitted yet.")}</div>`;
    return;
  }
  els.answersTable.innerHTML = `<div class="actions" style="margin-bottom: 10px;"><button class="btn secondary small" type="button" id="exportAnswersCsv">${t("Export all answers (CSV / Excel)")}</button></div>` +
    asked.map((question, index) => `<div class="panel" style="margin-bottom: 12px;"><div class="split-title"><strong>${index + 1}. ${escapeHtml(question.text)}</strong><span class="pill">${t(question.liveState === "open" ? "Live — answer now" : question.liveState === "closed" ? "Closed" : "Not opened yet")}</span></div>${state.questionKeys?.[question.id] ? `<p class="hint">${t("Correct answer:")} ${escapeHtml(state.questionKeys[question.id])}</p>` : ""}${questionResultsHtml(question)}</div>`).join("");
  document.getElementById("exportAnswersCsv")?.addEventListener("click", exportAnswersCsv);
}

function exportAnswersCsv() {
  const cell = value => `"${String(value ?? "").replace(/"/g, '""')}"`;
  const lines = [["Question #", "Question", "Order", "Name", "Username", "Answer", "Correct", "Reason", "Seconds after opening", "Submitted at"].map(cell).join(",")];
  state.questions.forEach((question, qIndex) => {
    const correct = state.questionKeys?.[question.id] || "";
    answersFor(question.id).forEach((answer, index) => {
      const seconds = question.openedAt ? Math.max(0, Math.round((new Date(answer.submitted_at) - new Date(question.openedAt)) / 1000)) : "";
      lines.push([qIndex + 1, question.text, index + 1, answer.profiles?.full_name || "", answer.profiles?.username || "", answer.choice, correct ? (answer.choice === correct ? "yes" : "no") : "", answer.reason, seconds, new Date(answer.submitted_at).toISOString()].map(cell).join(","));
    });
  });
  const blob = new Blob(["\ufeff" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `answers-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 2000);
}

async function saveLanding(event) {
  event.preventDefault();
  state.settings.landing = readLandingForm();
  await saveSettings();
}

async function saveMeeting(event) {
  event.preventDefault();
  state.settings.meeting = {
    enabled: true,
    reportHeading: els.adminReportHeading.value.trim(),
    reportSubheading: els.adminReportSubheading.value.trim(),
    title: els.adminMeetingTitle.value.trim(),
    time: els.adminMeetingTime.value.trim(),
    url: els.adminMeetingUrl.value.trim(),
    notes: els.adminMeetingNotes.value.trim()
  };
  await saveSettings();
}

async function clearMeeting() {
  state.settings.meeting = { ...state.settings.meeting, enabled: false, title: "", time: "", url: "", notes: "" };
  await saveSettings();
}

async function saveAppearance(event) {
  event.preventDefault();
  state.settings.appearance = {
    scheduleHeight: clampNumber(els.appearanceScheduleHeight.value, 130, 320, 165),
    heroHeight: clampNumber(els.appearanceHeroHeight.value, 220, 520, 330),
    avatarSize: clampNumber(els.appearanceAvatarSize.value, 56, 110, 74),
    panelPadding: clampNumber(els.appearancePanelPadding.value, 12, 30, 18),
    brandAlign: els.appearanceBrandAlign.value
  };
  await saveSettings();
}

async function resetAppearance() {
  state.settings.appearance = structuredClone(defaults.appearance);
  await saveSettings();
}

async function saveSettings() {
  const { error } = await supabase
    .from("app_settings")
    .upsert({ id: true, landing: state.settings.landing, meeting: state.settings.meeting, appearance: state.settings.appearance, ...(state.hasAccessColumn ? { access: state.settings.access || {} } : {}) });
  if (error) return showToast(error.message);
  showToast(t("Saved."));
  await loadSharedData();
  renderAll();
}

async function saveScheduleItem(event) {
  event.preventDefault();
  const payload = {
    id: els.scheduleId.value || undefined,
    date: els.scheduleDate.value,
    start_time: els.scheduleTime.value,
    end_time: els.scheduleEndTime.value || null,
    topic: els.scheduleTopic.value.trim(),
    notes: els.scheduleNotes.value.trim(),
    recording_url: els.scheduleRecordingUrl.value.trim(),
    recording_file_url: els.scheduleRecordingData.value || "",
    slides_url: els.scheduleSlidesUrl.value.trim(),
    slides_file_url: els.scheduleSlidesData.value || "",
    slides_name: els.scheduleSlidesName.value || "",
    slides_type: els.scheduleSlidesType.value || "",
    updated_by: currentUser.id,
    created_by: currentUser.id
  };
  const { error } = await supabase.from("schedules").upsert(payload);
  if (error) return showToast(error.message);
  clearScheduleForm();
  await loadSharedData();
  renderAll();
}

async function savePerson(event) {
  event.preventDefault();
  const payload = {
    id: els.personId.value || undefined,
    type: els.personType.value,
    name: els.personName.value.trim(),
    role_title: els.personRole.value.trim(),
    institution: els.personInstitution.value.trim(),
    location: els.personLocation.value.trim(),
    introduction: els.personIntro.value.trim(),
    photo_url: els.personPhotoData.value || "",
    tone: "",
    updated_by: currentUser.id,
    created_by: currentUser.id
  };
  const { error } = await supabase.from("people").upsert(payload);
  if (error) return showToast(error.message);
  clearPersonForm();
  await loadSharedData();
  renderAll();
}

async function saveQuestion(event) {
  event.preventDefault();
  const options = els.questionOptions.value.split(",").map(option => option.trim()).filter(Boolean);
  const payload = {
    id: els.questionId.value || undefined,
    text: els.questionText.value.trim(),
    options: options.length ? options : ["Yes", "No"],
    active: true,
    updated_by: currentUser.id
  };
  if (!payload.id) {
    payload.sort_order = state.questions.length + 1;
    payload.created_by = currentUser.id;
  }
  const { id: existingId, ...fields } = payload;
  const { data, error } = existingId
    ? await supabase.from("questions").update(fields).eq("id", existingId).select("id").single()
    : await supabase.from("questions").insert(fields).select("id").single();
  if (error) return showToast(friendlyError(error));
  const correct = els.questionCorrect?.value.trim() || "";
  if (correct && !payload.options.includes(correct)) showToast(t("The correct answer must match one of the options exactly."));
  if (data?.id && (correct || state.questionKeys?.[data.id])) {
    const keyResult = await supabase.from("question_keys").upsert({ question_id: data.id, correct_option: payload.options.includes(correct) ? correct : "" });
    if (keyResult.error) showToast(friendlyError(keyResult.error));
  }
  clearQuestionForm();
  await loadSharedData();
  renderAll();
}

async function saveProfileFromAdmin(event) {
  event.preventDefault();
  if (!els.userId.value) {
    showToast(t("Choose a user from the list below to edit. New people create their own account from the home page."));
    return;
  }
  if (els.userId.value === currentUser?.id && (els.userRole.value !== currentUser.role || els.userStatus.value !== "approved")) {
    showToast(t("You cannot change your own access level or status."));
    return;
  }
  const payload = {
    id: els.userId.value,
    username: els.userUsername.value.trim(),
    full_name: els.userFullName.value.trim(),
    email: els.userEmail.value.trim(),
    role: els.userRole.value,
    status: els.userStatus.value,
    discipline: els.userDiscipline.value.trim(),
    university: els.userUniversity.value.trim(),
    location: els.userLocation.value.trim(),
    bio: els.userBio.value.trim(),
    photo_url: els.userPhotoData.value || ""
  };
  if (payload.id !== currentUser?.id) {
    const target = state.users.find(entry => entry.id === payload.id);
    if (!canManageUser(target)) return showToast(t("Only the owner can change admins"));
    if (payload.role === "admin" && !currentUser?.isOwner) return showToast(t("Only the owner can make someone an admin."));
  }
  const { data, error } = await supabase.from("profiles").update(payload).eq("id", payload.id).select("id");
  if (error) return showToast(friendlyError(error));
  if (!data?.length) return showToast(t("You do not have permission to do that."));
  clearUserForm();
  await loadSharedData();
  renderAll();
}

async function saveMyProfile(event) {
  event.preventDefault();
  const payload = {
    username: els.profileUsernameInput.value.trim(),
    full_name: els.profileFullName.value.trim(),
    email: els.profileEmail.value.trim(),
    discipline: els.profileDiscipline.value.trim(),
    university: els.profileUniversity.value.trim(),
    location: els.profileLocation.value.trim(),
    bio: els.profileBio.value.trim(),
    photo_url: els.profilePhotoData.value || currentUser.photo || ""
  };
  const { error } = await supabase.from("profiles").update(payload).eq("id", currentUser.id);
  if (error) return showToast(error.message);
  if (els.profilePasswordInput.value) {
    const { error: passwordError } = await supabase.auth.updateUser({ password: els.profilePasswordInput.value });
    if (passwordError) return showToast(passwordError.message);
  }
  await loadSharedData();
  currentUser = state.users.find(user => user.id === currentUser.id) || currentUser;
  renderAll();
  showToast(t("Profile saved."));
}

async function submitAnswers() {
  if (!currentUser) return;
  const missing = state.questions.some(question => {
    const answer = normalizeAnswer(draftAnswers[question.id]);
    return !answer.choice || !answer.reason.trim();
  });
  if (missing) return showToast(t("Please select an answer and write a reason for every question."));
  const rows = state.questions.map(question => ({
    user_id: currentUser.id,
    question_id: question.id,
    choice: draftAnswers[question.id].choice,
    reason: draftAnswers[question.id].reason
  }));
  const { error } = await supabase.from("answers").insert(rows);
  if (error) return showToast(error.message);
  logActivity("answers_submitted", { title: `${rows.length} ${t("answers")}` });
  draftAnswers = {};
  await loadSharedData();
  renderAll();
}

async function sendLiveMessage(event) {
  event.preventDefault();
  const text = els.liveMessageInput.value.trim();
  if (!text) return showToast(t("Write a question first."));
  const { error } = await supabase.from("live_messages").insert({ user_id: currentUser.id, body: text });
  if (error) return showToast(error.message);
  logActivity("live_question", { title: text.slice(0, 120) });
  els.liveMessageInput.value = "";
}

async function raiseHand() {
  const { error } = await supabase.from("hand_raises").insert({ user_id: currentUser.id });
  if (error) return showToast(error.message);
  logActivity("hand_raise", {});
}

async function updateHandRaise(id, status) {
  const { error } = await supabase.from("hand_raises").update({ status, decided_at: new Date().toISOString() }).eq("id", id);
  if (error) return showToast(error.message);
  const request = state.handRaises.find(item => item.id === id);
  if (request) request.status = status;
  renderVideoParticipants();
  if (status === "approved") grantVideoToUser(state.handRaises.find(request => request.id === id)?.user_id);
}

async function toggleMediaPermission(userId, control) {
  const controls = getMediaControl(userId);
  const payload = {
    user_id: userId,
    mic_allowed: control === "mic" ? controls.mic_allowed === false : controls.mic_allowed !== false,
    camera_allowed: control === "camera" ? controls.camera_allowed === false : controls.camera_allowed !== false,
    updated_by: currentUser.id
  };
  const { error } = await supabase.from("media_controls").upsert(payload);
  if (error) return showToast(error.message);
}

async function clearLiveRoom() {
  const { error: mError } = await supabase.from("live_messages").delete().neq("id", "00000000-0000-0000-0000-000000000000");
  const { error: hError } = await supabase.from("hand_raises").delete().neq("id", "00000000-0000-0000-0000-000000000000");
  if (mError || hError) return showToast(mError?.message || hError.message);
}

async function deleteRow(table, id) {
  const { error } = await supabase.from(table).delete().eq("id", id);
  if (error) return showToast(error.message);
  await loadSharedData();
  renderAll();
}


async function uploadPersonPhoto() {
  const url = await uploadFile(await enhanceImage(els.personPhoto.files[0], "people"), "public-images", "people");
  if (url) els.personPhotoData.value = url;
}

async function uploadProfilePhoto() {
  const url = await uploadFile(await enhanceImage(els.profilePhoto.files[0], "profiles"), "public-images", "profiles");
  if (url) els.profilePhotoData.value = url;
}

async function uploadUserPhoto() {
  const url = await uploadFile(await enhanceImage(els.userPhoto.files[0], "profiles"), "public-images", "profiles");
  if (url) els.userPhotoData.value = url;
}

async function uploadScheduleRecording() {
  const url = await uploadFile(els.scheduleRecordingFile.files[0], "recordings", "recordings");
  if (url) els.scheduleRecordingData.value = url;
}

async function uploadScheduleSlides() {
  const file = els.scheduleSlidesFile.files[0];
  const url = await uploadFile(file, "presenter-slides", "slides");
  if (url) {
    els.scheduleSlidesData.value = url;
    els.scheduleSlidesName.value = file.name;
    els.scheduleSlidesType.value = file.type || "";
  }
}

async function presenterSlidesFileChange(event) {
  const input = event.target.closest("[data-presenter-slide-file]");
  if (!input) return;
  const item = state.schedule.find(entry => entry.id === input.dataset.presenterSlideFile);
  if (!item) return;
  const file = input.files[0];
  const url = await uploadFile(file, "presenter-slides", "slides");
  if (!url) return;
  const { error } = await supabase.rpc("update_schedule_slides", {
    schedule_id: item.id,
    slide_url: item.slidesUrl || "",
    slide_file_url: url,
    slide_name: file.name,
    slide_type: file.type || ""
  });
  if (error) return showToast(error.message);
  await loadSharedData();
  renderAll();
}

async function presenterSlidesClick(event) {
  const saveButton = event.target.closest("[data-presenter-save-slides]");
  if (!saveButton) return;
  const input = els.presenterSlidesList.querySelector(`[data-presenter-slide-url="${saveButton.dataset.presenterSaveSlides}"]`);
  const item = state.schedule.find(entry => entry.id === saveButton.dataset.presenterSaveSlides);
  const { error } = await supabase.rpc("update_schedule_slides", {
    schedule_id: saveButton.dataset.presenterSaveSlides,
    slide_url: input.value.trim(),
    slide_file_url: item?.slidesData || "",
    slide_name: item?.slidesName || "",
    slide_type: item?.slidesType || ""
  });
  if (error) return showToast(error.message);
  await loadSharedData();
  renderAll();
}

async function uploadFile(file, bucket, folder) {
  if (!file) return "";
  const extension = file.name.includes(".") ? file.name.split(".").pop() : "bin";
  const path = `${folder}/${currentUser.id}/${crypto.randomUUID()}.${extension}`;
  const { error } = await supabase.storage.from(bucket).upload(path, file, { upsert: false, contentType: file.type || undefined });
  if (error) {
    showToast(error.message);
    return "";
  }
  const { data } = supabase.storage.from(bucket).getPublicUrl(path);
  await supabase.from("uploads").insert({
    owner_id: currentUser.id,
    bucket,
    path,
    public_url: data.publicUrl,
    file_name: file.name,
    content_type: file.type || "",
    purpose: folder
  });
  return data.publicUrl;
}

function editSchedule(id) {
  const item = state.schedule.find(entry => entry.id === id);
  if (!item) return;
  els.scheduleId.value = item.id;
  els.scheduleDate.value = item.date;
  els.scheduleTime.value = item.time;
  els.scheduleEndTime.value = item.endTime || "";
  els.scheduleTopic.value = item.topic;
  els.scheduleNotes.value = item.notes || "";
  els.scheduleRecordingUrl.value = item.recordingUrl || "";
  els.scheduleRecordingData.value = item.recordingData || "";
  els.scheduleSlidesUrl.value = item.slidesUrl || "";
  els.scheduleSlidesData.value = item.slidesData || "";
  els.scheduleSlidesName.value = item.slidesName || "";
  els.scheduleSlidesType.value = item.slidesType || "";
}

function editPerson(id) {
  const person = state.people.find(entry => entry.id === id);
  if (!person) return;
  els.personId.value = person.id;
  els.personType.value = person.type;
  els.personName.value = person.name;
  els.personRole.value = person.role;
  els.personInstitution.value = person.institution;
  els.personLocation.value = person.location || "";
  els.personIntro.value = person.introduction || "";
  els.personPhotoData.value = person.photo || "";
}

function editQuestion(id) {
  const question = state.questions.find(entry => entry.id === id);
  if (!question) return;
  els.questionId.value = question.id;
  els.questionText.value = question.text;
  els.questionOptions.value = question.options.join(", ");
  if (els.questionCorrect) els.questionCorrect.value = state.questionKeys?.[question.id] || "";
}

function editUser(id) {
  const user = state.users.find(entry => entry.id === id);
  if (!user) return;
  els.userId.value = user.id;
  els.userFullName.value = user.name || "";
  els.userUsername.value = user.username || "";
  els.userPassword.value = "";
  const manageable = canManageUser(user);
  els.userAccountActions?.classList.toggle("hidden", !manageable);
  if (els.userNewPassword) els.userNewPassword.value = "";
  if (els.userBlockBtn) els.userBlockBtn.textContent = user.status === "rejected" ? t("Unblock account") : t("Block account");
  deleteArmedFor = "";
  if (els.userDeleteBtn) els.userDeleteBtn.textContent = t("Delete account");
  const adminOption = els.userRole.querySelector('option[value="admin"]');
  if (adminOption) adminOption.disabled = !currentUser?.isOwner && user.role !== "admin";
  els.userEmail.value = user.email || "";
  els.userRole.value = user.role || "user";
  els.userStatus.value = user.status || "approved";
  els.userForm.classList.remove("hidden");
  els.userFormTitle.classList.remove("hidden");
  els.userFormTitle.textContent = `Edit user — ${user.name}`;
  els.userFormTitle.scrollIntoView({ behavior: "smooth", block: "start" });
  els.userDiscipline.value = user.discipline || "";
  els.userUniversity.value = user.university || "";
  els.userLocation.value = user.location || "";
  els.userBio.value = user.bio || "";
  els.userPhotoData.value = user.photo || "";
}

function clearScheduleForm() {
  els.scheduleForm.reset();
  els.scheduleId.value = "";
  els.scheduleRecordingData.value = "";
  els.scheduleSlidesData.value = "";
  els.scheduleSlidesName.value = "";
  els.scheduleSlidesType.value = "";
}

function clearPersonForm() {
  els.personForm.reset();
  els.personId.value = "";
  els.personPhotoData.value = "";
}

function clearQuestionForm() {
  els.questionForm.reset();
  els.questionId.value = "";
}

function clearUserForm() {
  els.userForm.reset();
  els.userForm.classList.add("hidden");
  els.userFormTitle.classList.add("hidden");
  els.userId.value = "";
  els.userPhotoData.value = "";
}

function showReport() {
  showView("report");
}

function showProfile() {
  showView("profile");
}

function showPresenter() {
  showView("presenter");
}

function showAdmin() {
  showView("admin");
}

async function copyMeetingLink() {
  try {
    await navigator.clipboard.writeText(state.settings.meeting.url || "");
    showToast(t("Video meeting link copied."));
  } catch {
    showToast(t("Copy failed."));
  }
}

async function setLocalMedia({ mic, camera }) {
  const controls = getMediaControl(currentUser.id);
  if (mic && controls.mic_allowed === false) return showToast(t("Admin has muted your microphone."));
  if (camera && controls.camera_allowed === false) return showToast(t("Admin has blocked your camera."));
  stopLocalMedia();
  if (!mic && !camera) return renderMediaControls();
  try {
    mediaStream = await navigator.mediaDevices.getUserMedia({ audio: mic, video: camera });
    localMedia.mic = mic;
    localMedia.camera = camera;
    els.localMediaPreview.srcObject = mediaStream;
    localMedia.status = `${mic ? "Mic on" : "Mic off"} | ${camera ? "Camera on" : "Camera off"}`;
  } catch {
    localMedia.status = "Browser permission failed. Use HTTPS and allow camera/microphone.";
    showToast(t("Camera/microphone permission failed."));
  }
  renderMediaControls();
}

function stopLocalMedia(options = {}) {
  if (mediaStream) {
    mediaStream.getTracks().forEach(track => {
      if (options.micOnly && track.kind !== "audio") return;
      if (options.cameraOnly && track.kind !== "video") return;
      track.stop();
    });
  }
  if (!options.micOnly && !options.cameraOnly) {
    mediaStream = null;
    els.localMediaPreview.srcObject = null;
    localMedia = { mic: false, camera: false, status: "Mic and camera are off." };
    return;
  }
  if (options.micOnly) localMedia.mic = false;
  if (options.cameraOnly) {
    localMedia.camera = false;
    els.localMediaPreview.srcObject = null;
  }
}

/* ---- email reminders ---- */
function reminderSettings() {
  const r = state.settings.access?.reminders || {};
  const offsets = Array.isArray(r.offsets) ? r.offsets : [1440, 60];
  return { enabled: r.enabled !== false, timezone: r.timezone || "America/Los_Angeles", offsets };
}

function remindersOn() {
  const r = reminderSettings();
  return r.enabled && r.offsets.length > 0;
}

function renderReminderToggle() {
  if (!els.enableReminder || !currentUser) return;
  const on = currentUser.emailReminders && remindersOn();
  els.enableReminder.setAttribute("aria-pressed", String(on));
  els.enableReminder.classList.toggle("hidden", !remindersOn());
  els.enableReminderLabel.textContent = on ? t("Email reminders: On") : t("Email reminders: Off");
}

async function toggleEmailReminders() {
  if (!currentUser) return;
  if (!currentUser.hasReminderColumn) return showToast(t("Email reminders are not set up yet. Please ask the organizers."));
  const next = !currentUser.emailReminders;
  els.enableReminder.disabled = true;
  const { error } = await supabase.from("profiles").update({ email_reminders: next }).eq("id", currentUser.id);
  els.enableReminder.disabled = false;
  if (error) return showToast(t("Could not save. Please try again."));
  currentUser.emailReminders = next;
  renderReminderStatus();
  showToast(next ? t("Email reminders are on. We will email you before each session.") : t("Email reminders are off."));
}

function renderReminderSettings() {
  if (!els.reminderForm) return;
  const r = reminderSettings();
  els.reminderEnabled.checked = r.enabled;
  els.reminderDayBefore.checked = r.offsets.includes(1440);
  els.reminderHourBefore.checked = r.offsets.includes(60);
  if (![...els.reminderTimezone.options].some(o => o.value === r.timezone)) {
    els.reminderTimezone.add(new Option(r.timezone, r.timezone));
  }
  els.reminderTimezone.value = r.timezone;
}

async function saveReminderSettings(event) {
  event.preventDefault();
  if (!state.hasAccessColumn) return showToast(t("Run database update 0004 first."));
  const offsets = [];
  if (els.reminderDayBefore.checked) offsets.push(1440);
  if (els.reminderHourBefore.checked) offsets.push(60);
  state.settings.access = {
    ...(state.settings.access || {}),
    reminders: {
      ...(state.settings.access?.reminders || {}),
      enabled: els.reminderEnabled.checked,
      timezone: els.reminderTimezone.value,
      offsets
    }
  };
  await saveSettings();
  renderReminderStatus();
}

async function loadReminderStatus() {
  if (currentUser?.role !== "admin" || !els.reminderLog) return;
  const { data, error } = await supabase.rpc("reminder_status");
  if (error) {
    els.reminderConnection.textContent = t("Not set up");
    els.reminderConnection.className = "pill bad";
    els.reminderLog.innerHTML = `<div class="empty-state">${t("Database update 0005 has not been run yet.")}</div>`;
    return;
  }
  const ready = data.connected && data.scheduled;
  els.reminderConnection.textContent = ready ? t("Connected") : t("Not connected");
  els.reminderConnection.className = `pill ${ready ? "ok" : "bad"}`;
  const rows = data.recent || [];
  els.reminderLog.innerHTML = rows.length
    ? `<p class="hint" style="margin:0">${t("Recently sent")}</p>` + rows.map(row => {
        const ok = row.status >= 200 && row.status < 300;
        const pending = row.status === null || row.status === undefined;
        const when = new Date(row.sent_at).toLocaleString(currentLocale(), { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
        const result = pending ? `<span>${t("Sending…")}</span>` : ok ? `<span class="ok">${t("Delivered to Brevo")}</span>` : `<span class="bad" title="${escapeHtml(row.error || "")}">${t("Failed")}</span>`;
        return `<div class="log-row"><span>${escapeHtml(when)} · ${escapeHtml(row.email)} · ${escapeHtml(row.topic)}</span>${result}</div>`;
      }).join("")
    : `<div class="empty-state">${data.connected ? t("No reminders sent yet. They go out automatically before each session.") : t("Add the Brevo API key in Supabase Vault (name: brevo_api_key) to start sending.")}</div>`;
}

async function sendTestReminder() {
  els.sendTestReminder.disabled = true;
  const { data, error } = await supabase.rpc("send_test_reminder");
  if (error) {
    els.sendTestReminder.disabled = false;
    return showToast(error.message.includes("brevo_api_key") ? t("Add the Brevo API key in Supabase Vault (name: brevo_api_key) to start sending.") : t("Could not send the test reminder."));
  }
  showToast(`${t("Test reminder sent to")} ${data.email}`);
  let result = null;
  for (let i = 0; i < 6 && !(result && result.status); i += 1) {
    await new Promise(resolve => window.setTimeout(resolve, 1500));
    const check = await supabase.rpc("test_reminder_result", { request: data.request_id });
    result = check.data;
  }
  els.sendTestReminder.disabled = false;
  if (result?.status >= 200 && result.status < 300) showToast(`${t("Test reminder sent to")} ${data.email} ✓`);
  else if (result?.status) showToast(`${t("Brevo refused the email:")} ${String(result.error || result.status).slice(0, 160)}`);
}

function readLandingMetricsFromAdmin() {
  return [...els.landingMetricsAdminList.querySelectorAll("[data-landing-metric-value]")]
    .map(input => {
      const index = input.dataset.landingMetricValue;
      const label = els.landingMetricsAdminList.querySelector(`[data-landing-metric-label="${index}"]`);
      return { value: input.value.trim(), label: label?.value.trim() || "" };
    })
    .filter(item => item.value || item.label);
}

function readLandingCardsFromAdmin() {
  return [...els.landingCardsAdminList.querySelectorAll("[data-landing-card-title]")]
    .map(input => {
      const index = input.dataset.landingCardTitle;
      const text = els.landingCardsAdminList.querySelector(`[data-landing-card-text="${index}"]`);
      return { title: input.value.trim(), text: text?.value.trim() || "" };
    })
    .filter(item => item.title || item.text);
}

function normalizeLanding(landing = {}) {
  return {
    ...defaults.landing,
    ...landing,
    metrics: Array.isArray(landing.metrics) ? landing.metrics : defaults.landing.metrics,
    cards: Array.isArray(landing.cards) ? landing.cards : defaults.landing.cards,
    heroImages: Array.isArray(landing.heroImages) ? landing.heroImages : (landing.heroImage ? [landing.heroImage] : (Object.keys(landing).length ? [] : [defaults.landing.heroImage])),
    heroInterval: Number.isFinite(Number(landing.heroInterval)) ? Number(landing.heroInterval) : 6
  };
}

function normalizeProfile(row) {
  return {
    id: row.id,
    username: row.username || "",
    name: row.full_name || row.username || "Unnamed user",
    email: row.email || "",
    role: row.role || "user",
    status: row.status || "approved",
    updatesSeenAt: row.updates_seen_at || null,
    emailReminders: row.email_reminders !== false,
    hasReminderColumn: "email_reminders" in row,
    isOwner: row.is_owner === true,
    discipline: row.discipline || "",
    university: row.university || "",
    location: row.location || "",
    bio: row.bio || "",
    photo: row.photo_url || ""
  };
}

function normalizeSchedule(row) {
  return {
    id: row.id,
    date: row.date,
    time: row.start_time?.slice(0, 5) || "",
    endTime: row.end_time?.slice(0, 5) || "",
    topic: row.topic || "",
    notes: row.notes || "",
    recordingUrl: row.recording_url || "",
    recordingData: row.recording_file_url || "",
    slidesUrl: row.slides_url || "",
    slidesData: row.slides_file_url || "",
    slidesName: row.slides_name || "",
    slidesType: row.slides_type || ""
  };
}

function normalizePerson(row) {
  return {
    id: row.id,
    type: row.type,
    name: row.name || "",
    role: row.role_title || "",
    institution: row.institution || "",
    location: row.location || "",
    introduction: row.introduction || "",
    photo: row.photo_url || "",
    tone: row.tone || ""
  };
}

function normalizeQuestion(row) {
  return {
    id: row.id,
    text: row.text,
    options: Array.isArray(row.options) ? row.options : ["Yes", "No"],
    // Databases before update 0008 have no live_state: treat active questions as open.
    liveState: row.live_state || (row.active === false ? "draft" : "open"),
    openedAt: row.opened_at || null,
    closedAt: row.closed_at || null,
    createdBy: row.created_by || null,
    active: row.active !== false
  };
}

function canEditQuestion(question) {
  return currentUser?.role === "admin" || (currentUser?.role === "presenter" && question.createdBy === currentUser.id);
}

function isStaff() {
  return currentUser?.status !== "pending" && (currentUser?.role === "admin" || currentUser?.role === "presenter");
}

function getMediaControl(userId) {
  return state.mediaControls.find(item => item.user_id === userId) || { user_id: userId, mic_allowed: true, camera_allowed: true };
}

function hasSubmitted() {
  const activeIds = new Set(state.questions.map(question => question.id));
  return state.answers.some(answer => answer.user_id === currentUser?.id && activeIds.has(answer.question_id));
}

// The meeting card's time is free text such as "08:30 - 09:30". When it looks
// like a time range, show it in every US time zone like the schedule does.
function formatMeetingTime(text) {
  const value = String(text || "");
  const match = value.match(/^\s*(\d{1,2}:\d{2})\s*(?:-|–|to)?\s*(\d{1,2}:\d{2})?\s*$/);
  if (!match) return value;
  const next = getNextSession();
  const date = next?.date || new Intl.DateTimeFormat("en-CA", { timeZone: sessionTimeZone(), year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  return formatTimeRange({ date, time: match[1].padStart(5, "0"), endTime: match[2] ? match[2].padStart(5, "0") : "" });
}

// Video rooms that can run inside the app (Daily, or a self-hosted Jitsi / Whereby room).
// Zoom, Teams and Google Meet do not allow this, so they still open in their own app.
function isEmbeddableVideo(url) {
  try {
    const host = new URL(url).hostname.toLowerCase();
    return /(^|\.)daily\.co$/.test(host) || /(^|\.)whereby\.com$/.test(host) || /(^|\.)8x8\.vc$/.test(host);
  } catch {
    return false;
  }
}

let dailyCall = null;

async function openVideoRoom(url) {
  els.videoRoomPopout.href = url;
  els.videoRoom.classList.remove("hidden");
  updateQuestionGate();
  els.videoRoom.scrollIntoView({ behavior: "smooth", block: "start" });
  logActivity("video_join", { title: "in-app video" });
  let host = "";
  try { host = new URL(url).hostname; } catch { /* not a URL */ }
  if (/(^|\.)daily\.co$/.test(host)) {
    try {
      // Daily's own library fills in each person's name from their account.
      const { default: DailyIframe } = await import("@daily-co/daily-js");
      await closeDailyCall();
      els.videoRoomFrame.classList.add("hidden");
      dailyCall = DailyIframe.createFrame(els.videoRoomFrame.parentElement, {
        iframeStyle: { position: "absolute", inset: "0", width: "100%", height: "100%", border: "0" },
        showLeaveButton: true,
        showFullscreenButton: true,
        userName: currentUser?.name || ""
      });
      dailyCall.on("left-meeting", () => closeVideoRoom());
      ["joined-meeting", "participant-joined", "participant-updated", "participant-left"].forEach(name => dailyCall.on(name, renderVideoParticipants));
      dailyCall.on("participant-updated", syncRecordingMic);
      dailyCall.on("participant-joined", () => announceRecording());
      dailyCall.on("app-message", event => {
        if (event?.data?.nr === "recording") showRecordingBadge(Boolean(event.data.on));
      });
      let token = null;
      try {
        const roomName = new URL(url).pathname.replace(/^\/+|\/+$/g, "");
        const result = await supabase.rpc("daily_meeting_token", { room: roomName });
        if (!result.error && result.data) token = result.data;
      } catch { /* join without a token */ }
      await dailyCall.join(token ? { url, token } : { url, userName: currentUser?.name || "" });
      els.videoHostPanel?.classList.toggle("hidden", !(token && isStaff()));
      renderVideoParticipants();
      return;
    } catch (error) {
      console.warn("Daily library failed, falling back to the plain room page", error);
      await closeDailyCall();
    }
  }
  els.videoRoomFrame.classList.remove("hidden");
  els.videoRoomFrame.src = url;
}

const ALL_MEDIA = ["audio", "video"];

function canSendMedia(participant) {
  const send = participant?.permissions?.canSend;
  if (send === true) return true;
  if (!send) return false;
  return send.has ? send.has("audio") || send.has("video") : Array.isArray(send) && send.length > 0;
}

const hostFilter = { text: "" };

function renderVideoParticipants() {
  renderRaiseHandButton();
  if (!dailyCall || !els.videoParticipants || els.videoHostPanel?.classList.contains("hidden")) return;
  let people = [];
  try { people = Object.values(dailyCall.participants()).filter(person => !person.local && !person.owner); } catch { return; }
  const pendingHands = state.handRaises.filter(request => request.status === "pending");
  const handFor = person => pendingHands.find(request => request.user_id === person.user_id);
  const raised = people.filter(handFor);
  const talking = people.filter(person => !handFor(person) && canSendMedia(person));
  const filter = hostFilter.text.trim().toLowerCase();
  const others = people.filter(person => !handFor(person) && !canSendMedia(person) && (!filter || (person.user_name || "").toLowerCase().includes(filter)));
  els.videoSummary.textContent = `${people.length} ${t("in the video")} · ✋ ${raised.length} · 🎤 ${talking.length}`;
  const row = (person, extra = "") => {
    const allowed = canSendMedia(person);
    const micOn = person.tracks?.audio?.state === "playable";
    const camOn = person.tracks?.video?.state === "playable";
    const hand = handFor(person);
    return `<div class="video-person ${hand ? "host-hand" : ""}"><span>${hand ? "✋ " : ""}<strong>${escapeHtml(person.user_name || t("Participant"))}</strong> <span class="hint">${micOn ? "🎤" : "🔇"} ${camOn ? "📷" : ""}</span></span>
      <span class="row-actions">${extra}${allowed
        ? `<button class="btn warn small" type="button" data-video-revoke="${person.session_id}">${t("Mute")}</button>`
        : `<button class="btn small" type="button" data-video-allow="${person.session_id}" ${hand ? `data-hand-id="${hand.id}"` : ""}>${t("Let speak")}</button>`}</span></div>`;
  };
  els.videoParticipants.innerHTML = people.length ? `
    ${raised.length ? `<div class="host-group-title">✋ ${t("Raised hands")} (${raised.length})</div>${raised.map(person => row(person, `<button class="btn secondary small" type="button" data-hand-dismiss="${handFor(person).id}">${t("Dismiss")}</button>`)).join("")}` : ""}
    ${talking.length ? `<div class="host-group-title">🎤 ${t("Can talk now")} (${talking.length})</div>${talking.map(person => row(person)).join("")}` : ""}
    <div class="host-group-title">👥 ${t("Listening")} (${people.length - raised.length - talking.length})</div>
    <input class="host-search" id="hostSearch" placeholder="${t("Search a name…")}" value="${escapeHtml(hostFilter.text)}" style="width: 100%; margin-bottom: 6px;">
    ${others.map(person => row(person)).join("") || `<div class="hint">${t("No one here.")}</div>`}`
    : `<div class="hint">${t("No attendees in the video yet.")}</div>`;
  els.videoParticipants.querySelectorAll("[data-video-allow]").forEach(button => button.addEventListener("click", () => {
    setParticipantMedia(button.dataset.videoAllow, true);
    if (button.dataset.handId) updateHandRaise(button.dataset.handId, "approved");
  }));
  els.videoParticipants.querySelectorAll("[data-video-revoke]").forEach(button => button.addEventListener("click", () => setParticipantMedia(button.dataset.videoRevoke, false)));
  els.videoParticipants.querySelectorAll("[data-hand-dismiss]").forEach(button => button.addEventListener("click", () => updateHandRaise(button.dataset.handDismiss, "declined")));
  const search = document.getElementById("hostSearch");
  search?.addEventListener("input", () => {
    hostFilter.text = search.value;
    const position = search.selectionStart;
    renderVideoParticipants();
    const again = document.getElementById("hostSearch");
    again?.focus();
    again?.setSelectionRange(position, position);
  });
}

function renderRaiseHandButton() {
  if (!els.videoRaiseHand) return;
  const show = Boolean(dailyCall) && !isStaff() && !els.videoRoom.classList.contains("hidden");
  els.videoRaiseHand.classList.toggle("hidden", !show);
  if (!show) return;
  const mine = state.handRaises.find(request => request.user_id === currentUser?.id && request.status === "pending");
  els.videoRaiseHand.classList.toggle("selected", Boolean(mine));
  els.videoRaiseHand.lastElementChild.textContent = mine ? t("Hand raised") : t("Raise hand");
}

function setParticipantMedia(sessionId, allow) {
  if (!dailyCall) return;
  try {
    dailyCall.updateParticipant(sessionId, { updatePermissions: { canSend: allow ? ALL_MEDIA : false } });
  } catch (error) {
    showToast(friendlyError(error));
  }
  setTimeout(renderVideoParticipants, 800);
}

async function setEveryoneCanTalk(allow) {
  if (dailyCall) {
    try {
      const updates = {};
      Object.values(dailyCall.participants()).forEach(person => {
        if (!person.local && !person.owner) updates[person.session_id] = { updatePermissions: { canSend: allow ? ALL_MEDIA : false } };
      });
      if (Object.keys(updates).length) dailyCall.updateParticipants(updates);
    } catch (error) {
      showToast(friendlyError(error));
    }
  }
  // Admins also remember the choice for people who join later.
  if (currentUser?.role === "admin") {
    const access = state.settings.access || {};
    state.settings.access = { ...access, video: { ...(access.video || {}), everyoneCanTalk: allow } };
    await saveSettings();
  }
  showToast(allow ? t("Everyone can now use their microphone and camera.") : t("Everyone is muted. Allow people one by one."));
  setTimeout(renderVideoParticipants, 800);
}

// Approving a raised hand also lets that person talk in the video.
function grantVideoToUser(userId) {
  if (!dailyCall || !userId) return;
  try {
    const person = Object.values(dailyCall.participants()).find(entry => entry.user_id === userId);
    if (person) setParticipantMedia(person.session_id, true);
  } catch { /* not in the video */ }
}

async function closeDailyCall() {
  if (!dailyCall) return;
  const call = dailyCall;
  dailyCall = null;
  try { await call.leave(); } catch { /* already left */ }
  try { await call.destroy(); } catch { /* already gone */ }
}

function closeVideoRoom() {
  if (recorder.media) stopRecording();
  showRecordingBadge(false);
  closeDailyCall();
  els.videoHostPanel?.classList.add("hidden");
  els.videoRoomFrame.src = "about:blank";
  els.videoRoomFrame.classList.remove("hidden");
  els.videoRoom.classList.add("hidden");
}

/* ---- Session recording (saved on the host's own computer) ---- */
const recorder = { media: null, chunks: [], streams: [], audio: null, micGain: null, startedAt: 0, timer: null, ext: "webm", type: "" };
let recBadgeTimer = null;

function pickRecordingType() {
  const options = [
    ["video/mp4;codecs=avc1,mp4a.40.2", "mp4"],
    ["video/mp4;codecs=avc1,opus", "mp4"],
    ["video/mp4", "mp4"],
    ["video/webm;codecs=vp9,opus", "webm"],
    ["video/webm;codecs=vp8,opus", "webm"],
    ["video/webm", "webm"]
  ];
  return options.find(([type]) => window.MediaRecorder?.isTypeSupported?.(type)) || ["", "webm"];
}

function formatClock(ms) {
  const total = Math.floor(ms / 1000);
  const parts = [Math.floor(total / 3600), Math.floor(total / 60) % 60, total % 60];
  return parts.map(part => String(part).padStart(2, "0")).join(":");
}

async function startRecording() {
  if (recorder.media) return;
  if (!navigator.mediaDevices?.getDisplayMedia || !window.MediaRecorder) {
    showToast(t("Recording needs Chrome or Edge on a computer."));
    return;
  }
  let screen;
  try {
    screen = await navigator.mediaDevices.getDisplayMedia({
      video: { frameRate: 15, displaySurface: "browser" },
      audio: { suppressLocalAudioPlayback: false },
      preferCurrentTab: true,
      selfBrowserSurface: "include",
      surfaceSwitching: "exclude",
      systemAudio: "include"
    });
  } catch {
    showToast(t("Recording was not started."));
    return;
  }
  const streams = [screen];
  const audio = new AudioContext();
  const mix = audio.createMediaStreamDestination();
  const tabAudio = screen.getAudioTracks().length > 0;
  if (tabAudio) audio.createMediaStreamSource(screen).connect(mix);
  let micGain = null;
  try {
    const mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    streams.push(mic);
    micGain = audio.createGain();
    audio.createMediaStreamSource(mic).connect(micGain).connect(mix);
  } catch { /* no microphone: other people are still recorded */ }
  const tracks = [...screen.getVideoTracks()];
  if (tabAudio || micGain) tracks.push(...mix.stream.getAudioTracks());
  const [type, ext] = pickRecordingType();
  let media;
  try {
    media = new MediaRecorder(new MediaStream(tracks), { ...(type ? { mimeType: type } : {}), videoBitsPerSecond: 1200000, audioBitsPerSecond: 96000 });
  } catch (error) {
    streams.forEach(stream => stream.getTracks().forEach(track => track.stop()));
    audio.close().catch(() => {});
    showToast(friendlyError(error));
    return;
  }
  Object.assign(recorder, { media, chunks: [], streams, audio, micGain, startedAt: Date.now(), ext, type: media.mimeType || type || "video/webm" });
  media.ondataavailable = event => { if (event.data?.size) recorder.chunks.push(event.data); };
  media.onstop = saveRecording;
  screen.getVideoTracks()[0]?.addEventListener("ended", () => stopRecording());
  media.start(2000);
  syncRecordingMic();
  recorder.timer = window.setInterval(() => {
    renderRecordingStatus();
    if ((Date.now() - recorder.startedAt) % 15000 < 1000) announceRecording();
  }, 1000);
  renderRecordingStatus();
  announceRecording();
  showRecordingBadge(true);
  logActivity("recording_start", { title: "session recording" });
  if (!tabAudio) showToast(t("The tab sound was not shared, so other people's voices will be missing. Stop and start again, and tick “Share tab audio”."));
}

function stopRecording() {
  const media = recorder.media;
  if (!media) return;
  window.clearInterval(recorder.timer);
  recorder.timer = null;
  if (media.state !== "inactive") media.stop();
  else saveRecording();
}

function saveRecording() {
  const { chunks, streams, audio, ext, type, startedAt } = recorder;
  if (!recorder.media) return;
  recorder.media = null;
  streams.forEach(stream => stream.getTracks().forEach(track => track.stop()));
  audio?.close().catch(() => {});
  Object.assign(recorder, { chunks: [], streams: [], audio: null, micGain: null });
  announceRecording(false);
  showRecordingBadge(false);
  renderRecordingStatus();
  if (!chunks.length) return;
  const blob = new Blob(chunks, { type: type.split(";")[0] || "video/webm" });
  const stamp = new Intl.DateTimeFormat("en-CA", { timeZone: sessionTimeZone(), year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(startedAt)).replace(/[^0-9]+/g, "-");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `NephroRounds-recording-${stamp}.${ext}`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(link.href), 120000);
  logActivity("recording_saved", { title: `${Math.round(blob.size / 1048576)} MB, ${formatClock(Date.now() - startedAt)}` });
  showToast(t("Recording saved to your Downloads folder. To share it, open Admin console → Schedule → Edit, then add a recording link or upload the file."));
}

function renderRecordingStatus() {
  if (!els.videoRecord) return;
  const on = Boolean(recorder.media);
  els.videoRecord.classList.toggle("recording", on);
  els.videoRecord.lastElementChild.textContent = on ? t("Stop and save") : t("Record session");
  els.videoRecord.firstChild.textContent = on ? "⏹ " : "⏺ ";
  els.videoRecStatus.textContent = on
    ? `● ${t("Recording")} ${formatClock(Date.now() - recorder.startedAt)}`
    : t("Saves a video file to your computer. Keep this tab open and visible while recording.");
}

// Follow the host's own mute button in the video.
function syncRecordingMic() {
  if (!recorder.micGain || !dailyCall) return;
  try { recorder.micGain.gain.value = dailyCall.participants().local?.audio ? 1 : 0; } catch { /* call ended */ }
}

// Tell everyone in the video that the session is being recorded.
function announceRecording(on = Boolean(recorder.media)) {
  if (!dailyCall) return;
  try { dailyCall.sendAppMessage({ nr: "recording", on }, "*"); } catch { /* not joined yet */ }
}

function showRecordingBadge(on) {
  if (!els.videoRecBadge) return;
  els.videoRecBadge.classList.toggle("hidden", !on);
  window.clearTimeout(recBadgeTimer);
  if (on && !recorder.media) recBadgeTimer = window.setTimeout(() => els.videoRecBadge.classList.add("hidden"), 40000);
}

function getMeetingStartDate() {
  const match = (state.settings.meeting.time || "").match(/(\d{1,2}):(\d{2})/);
  if (!match) return null;
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: sessionTimeZone(), year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  return zonedDate(today, `${match[1]}:${match[2]}`);
}

function openSlides(id) {
  const item = state.schedule.find(entry => entry.id === id);
  const href = item?.slidesUrl || item?.slidesData || "";
  if (!href) return;
  els.slideViewerTitle.textContent = `${item.topic} slides`;
  els.slideViewerPanel.classList.remove("hidden");
  els.slideFrame.src = href;
  els.slideOpenLink.href = href;
  els.slideViewerPanel.scrollIntoView({ behavior: "smooth", block: "start" });
}

function renderSlidesButton(item) {
  if (!item.slidesUrl && !item.slidesData) return "";
  return `<button class="recording-link slides-link" type="button" data-view-slides="${item.id}">${t("View slides")}</button>`;
}

function renderRecordingButton(item) {
  const href = item.recordingUrl || item.recordingData || "";
  if (!href) return "";
  const safe = safeUrl(href);
  if (!safe) return "";
  return `<a class="recording-link" href="${escapeHtml(safe)}" target="_blank" rel="noreferrer">${t("Watch recording")}</a>`;
}

function renderAvatar(person) {
  const initials = getInitials(person.name);
  const tone = person.tone || "";
  if (person.photo) return `<div class="avatar ${escapeHtml(tone)}"><img src="${person.photo}" alt="${escapeHtml(person.name)}"></div>`;
  return `<div class="avatar ${escapeHtml(tone)}">${escapeHtml(initials)}</div>`;
}

function notesToTasks(notes) {
  return String(notes || "").split("\n").map(item => item.trim()).filter(Boolean).map(item => `<div class="task">${escapeHtml(item)}</div>`).join("");
}

function normalizeAnswer(answer) {
  if (!answer) return { choice: "", reason: "" };
  if (typeof answer === "string") return { choice: answer, reason: "" };
  return { choice: answer.choice || "", reason: answer.reason || "" };
}

function buildThankYouBody(user, session) {
  return `Dear ${user.name},\n\n${els.thankYouMessage.value}\n\nThis confirms that you participated in: ${session.topic}\nDate: ${formatScheduleDate(session.date)}\nTime: ${formatTimeRange(session)}\n\nWith appreciation,\nNephroRounds Team`;
}

function getRoleLabel(role) {
  if (role === "admin") return t("Administrator");
  if (role === "presenter") return t("Presenter");
  return t("Clinician");
}

function getBrandJustify(value) {
  if (value === "center") return "center";
  if (value === "right") return "flex-end";
  return "flex-start";
}

function getInitials(name) {
  return String(name || "NR").split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join("").toUpperCase();
}

function formatScheduleDate(value) {
  if (!value) return t("No date");
  return new Intl.DateTimeFormat(currentLocale(), { weekday: "short", month: "short", day: "numeric", year: "numeric" }).format(new Date(`${value}T00:00:00`));
}

const US_TIME_ZONES = ["America/Los_Angeles", "America/Denver", "America/Chicago", "America/New_York"];

function zoneLabel(date, timeZone) {
  try {
    return new Intl.DateTimeFormat("en-US", { timeZone, timeZoneName: "short" })
      .formatToParts(date).find(part => part.type === "timeZoneName")?.value || timeZone;
  } catch {
    return timeZone;
  }
}

function formatTimeRange(item) {
  if (!item.time) return t("No time");
  const start = sessionStart(item);
  if (!start) return item.endTime ? `${item.time} - ${item.endTime}` : item.time;
  const zone = sessionTimeZone();
  const clockIn = (date, timeZone) => new Intl.DateTimeFormat("en-US", { timeZone, hour: "numeric", minute: "2-digit" }).format(date);
  const range = item.endTime ? `${clockIn(start, zone)} - ${clockIn(sessionEnd(item), zone)}` : clockIn(start, zone);
  let text = `${range} ${zoneLabel(start, zone)}`;
  // Also show the start time in each mainland US time zone.
  const shownOffsets = [zoneOffsetMs(start.getTime(), zone)];
  US_TIME_ZONES.forEach(usZone => {
    const offset = zoneOffsetMs(start.getTime(), usZone);
    if (shownOffsets.includes(offset)) return;
    shownOffsets.push(offset);
    const clock = clockIn(start, usZone);
    text += ` · ${clock} ${zoneLabel(start, usZone)}`;
  });
  // Viewers outside these zones also see the time on their own clock.
  const viewerZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  if (viewerZone && !shownOffsets.includes(zoneOffsetMs(start.getTime(), viewerZone))) {
    const local = new Intl.DateTimeFormat(currentLocale(), { weekday: "short", hour: "numeric", minute: "2-digit" }).format(start);
    text += ` (${local} ${t("your time")})`;
  }
  return text;
}

function formatDate(value) {
  return new Intl.DateTimeFormat(currentLocale(), { dateStyle: "short", timeStyle: "short" }).format(new Date(value));
}

function clampNumber(value, min, max, fallback) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, number));
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

/* ------------------------------------------------------------------
   Views / navigation
------------------------------------------------------------------ */

function showView(name) {
  if (!currentUser) return;
  if (name === "presenter" && currentUser.role !== "presenter") return;
  if (name === "admin" && currentUser.role !== "admin") return;
  if (name === "activity" && !currentUser.isOwner) return;
  for (const view of VIEWS) {
    els[`${view}View`].classList.toggle("hidden", view !== name);
    els[`${view}Tab`].classList.toggle("active", view === name);
  }
  if (name === "profile") {
    renderProfile();
    renderPasskeys();
  }
  if (name === "admin") renderAdmin();
  if (name === "training") renderTraining();
  if (name === "projects") renderProjects();
  if (name === "activity") {
    state.unseenAlerts = 0;
    renderActivityBadge();
    renderActivity();
  }
  logView(name);
  if (name === "updates") {
    renderUpdates();
    markUpdatesSeen();
  }
  els[`${name}Tab`].scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
  window.scrollTo({ top: 0, behavior: "smooth" });
}

/* ------------------------------------------------------------------
   Extra data (tolerant: app keeps working before migration 0003)
------------------------------------------------------------------ */
async function loadExtraData() {
  const [programs, lessons, progress] = await Promise.all([
    supabase.from("training_programs").select("*").order("sort_order").order("created_at"),
    supabase.from("training_lessons").select("*").order("sort_order").order("created_at"),
    supabase.from("training_progress").select("*")
  ]);
  state.trainingReady = !programs.error;
  state.programs = programs.error ? [] : programs.data || [];
  state.lessons = lessons.error ? [] : lessons.data || [];
  state.progress = progress.error ? [] : progress.data || [];

  const [projects, interest, activity] = await Promise.all([
    supabase.from("projects").select("*").order("sort_order").order("updated_at", { ascending: false }),
    supabase.from("project_interest").select("*"),
    currentUser?.isOwner
      ? supabase.from("activity_log").select("*").order("created_at", { ascending: false }).limit(2000)
      : Promise.resolve({ data: [], error: null })
  ]);
  state.projectsReady = !projects.error;
  state.projects = projects.error ? [] : projects.data || [];
  state.projectInterest = interest.error ? [] : interest.data || [];
  state.activityReady = !projects.error;
  if (currentUser?.isOwner && !activity.error) state.activity = activity.data || [];
}

/* ------------------------------------------------------------------
   Updates
------------------------------------------------------------------ */

function visibleUpdates() {
  return state.announcements
    .filter(item => item.active !== false)
    .sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) || new Date(b.created_at) - new Date(a.created_at));
}

function isUnread(item) {
  if (!currentUser) return false;
  if (!currentUser.updatesSeenAt) return true;
  return new Date(item.created_at) > new Date(currentUser.updatesSeenAt);
}

function renderUpdateCard(item, { compact = false } = {}) {
  const category = UPDATE_LABELS[item.category] ? item.category : "update";
  const link = safeUrl(item.link_url);
  return `<article class="update-card ${category} ${!compact && isUnread(item) ? "unread" : ""}">
    <div class="update-head">
      <div>
        <span class="tag ${category}">${updateLabel(category)}</span>
        ${item.pinned ? `<span class="tag pin">${t("Pinned")}</span>` : ""}
        ${!compact && isUnread(item) ? `<span class="tag">${t("New")}</span>` : ""}
      </div>
      <small class="hint">${formatRelative(item.created_at)}</small>
    </div>
    <h4>${escapeHtml(item.title)}</h4>
    ${item.body ? `<p>${escapeHtml(compact && item.body.length > 220 ? `${item.body.slice(0, 220)}…` : item.body)}</p>` : ""}
    ${link ? `<a class="update-link" href="${escapeHtml(link)}" target="_blank" rel="noreferrer">${t("Open link")} →</a>` : ""}
  </article>`;
}

function renderUpdates() {
  const filter = state.updateFilter || "all";
  const items = visibleUpdates().filter(item => filter === "all" || (item.category || "update") === filter);
  els.updatesList.innerHTML = items.length
    ? items.map(item => renderUpdateCard(item)).join("")
    : `<div class="empty-state">${t("Nothing here yet.")}</div>`;
  document.querySelectorAll("[data-update-filter]").forEach(button => {
    button.classList.toggle("active", button.dataset.updateFilter === filter);
  });
}

function renderUpdatesBadge() {
  const unread = visibleUpdates().filter(isUnread).length;
  els.updatesBadge.textContent = unread > 9 ? "9+" : String(unread);
  els.updatesBadge.classList.toggle("hidden", unread === 0);
}

function renderPinnedUpdates() {
  const pinned = visibleUpdates().filter(item => item.pinned).slice(0, 3);
  els.pinnedUpdates.innerHTML = pinned.map(item => renderUpdateCard(item, { compact: true })).join("");
  els.pinnedUpdates.classList.toggle("hidden", pinned.length === 0);
}

async function markUpdatesSeen() {
  if (!currentUser) return;
  const now = new Date().toISOString();
  const { error } = await supabase.from("profiles").update({ updates_seen_at: now }).eq("id", currentUser.id);
  if (error) return;
  // Keep the "New" highlight visible for this visit, clear the badge.
  window.setTimeout(() => {
    currentUser.updatesSeenAt = now;
    renderUpdatesBadge();
  }, 1500);
}

function notifyNewUpdates(previousIds) {
  if (!previousIds) return;
  const fresh = visibleUpdates().filter(item => !previousIds.has(item.id));
  if (!fresh.length) return;
  const first = fresh[0];
  showToast(`${updateLabel(first.category)}: ${first.title}`);
  if ("Notification" in window && Notification.permission === "granted" && document.hidden) {
    new Notification(first.title, { body: first.body?.slice(0, 140) || "" });
  }
}

function renderUpdatesAdmin() {
  const items = [...state.announcements].sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  els.updatesAdminList.innerHTML = items.length ? items.map(item => `
    <article class="editable-row"><div><span class="tag ${escapeHtml(item.category || "update")}">${t(UPDATE_LABELS[item.category] || "Update")}</span>${item.pinned ? ` <span class="tag pin">${t("Pinned")}</span>` : ""}${item.active === false ? ` <span class="tag">${t("Hidden")}</span>` : ""}<br><strong>${escapeHtml(item.title)}</strong><p class="hint">${formatDate(item.created_at)}<br>${escapeHtml((item.body || "").slice(0, 160))}</p></div><div class="row-actions"><button class="btn secondary small" type="button" data-edit-update="${item.id}">${t("Edit")}</button><button class="btn warn small" type="button" data-remove-update="${item.id}">${t("Remove")}</button></div></article>`).join("") : `<div class="empty-state">${t("Nothing published yet.")}</div>`;
  els.updatesAdminList.querySelectorAll("[data-edit-update]").forEach(button => button.addEventListener("click", () => editUpdate(button.dataset.editUpdate)));
  els.updatesAdminList.querySelectorAll("[data-remove-update]").forEach(button => button.addEventListener("click", () => confirmDelete("announcements", button.dataset.removeUpdate, "this update")));
}

async function saveUpdate(event) {
  event.preventDefault();
  const payload = {
    title: els.updateTitle.value.trim(),
    body: els.updateBody.value.trim(),
    category: els.updateCategory.value,
    link_url: els.updateLink.value.trim(),
    pinned: els.updatePinned.checked,
    active: els.updateActive.checked
  };
  if (els.updateId.value) payload.id = els.updateId.value;
  else payload.created_by = currentUser.id;
  const { error } = await supabase.from("announcements").upsert(payload);
  if (error) return showToast(friendlyError(error));
  clearUpdateForm();
  await refresh();
  showToast(t("Published."));
}

function editUpdate(id) {
  const item = state.announcements.find(entry => entry.id === id);
  if (!item) return;
  els.updateId.value = item.id;
  els.updateTitle.value = item.title || "";
  els.updateBody.value = item.body || "";
  els.updateCategory.value = item.category || "update";
  els.updateLink.value = item.link_url || "";
  els.updatePinned.checked = Boolean(item.pinned);
  els.updateActive.checked = item.active !== false;
  els.updateTitle.focus();
}

function clearUpdateForm() {
  els.updateForm.reset();
  els.updateId.value = "";
  els.updateActive.checked = true;
}

/* ------------------------------------------------------------------
   Sessions, countdown, calendar reminders
------------------------------------------------------------------ */
// Session dates and times are entered as wall-clock times in the organizers'
// time zone (the same zone the email reminders use), not the viewer's zone.
function sessionTimeZone() {
  return reminderSettings().timezone || "America/Los_Angeles";
}

function zoneOffsetMs(utcMs, timeZone) {
  const parts = {};
  new Intl.DateTimeFormat("en-US", {
    timeZone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit"
  }).formatToParts(new Date(utcMs)).forEach(part => { parts[part.type] = part.value; });
  const asUtc = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour % 24, +parts.minute, +parts.second);
  return asUtc - utcMs;
}

function zonedDate(dateText, timeText, timeZone = sessionTimeZone()) {
  const d = String(dateText || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  const tm = String(timeText || "").match(/^(\d{1,2}):(\d{2})/);
  if (!d || !tm) return null;
  const wall = Date.UTC(+d[1], +d[2] - 1, +d[3], +tm[1], +tm[2]);
  try {
    let utc = wall - zoneOffsetMs(wall, timeZone);
    utc = wall - zoneOffsetMs(utc, timeZone);
    return new Date(utc);
  } catch {
    return new Date(`${d[0]}T${tm[1].padStart(2, "0")}:${tm[2]}:00`);
  }
}

function sessionStart(item) {
  if (!item?.date || !item.time) return null;
  return zonedDate(item.date, item.time);
}

function sessionEnd(item) {
  const start = sessionStart(item);
  if (!start) return null;
  if (item.endTime) {
    const end = zonedDate(item.date, item.endTime);
    if (end && end > start) return end;
  }
  return new Date(start.getTime() + 60 * 60000);
}

function upcomingSessions() {
  const now = Date.now();
  return state.schedule
    .filter(item => {
      const end = sessionEnd(item);
      return end && end.getTime() > now;
    })
    .sort((a, b) => sessionStart(a) - sessionStart(b));
}

function getNextSession() {
  return upcomingSessions()[0] || null;
}

function renderNextSession() {
  const next = getNextSession();
  els.nextSessionCard.classList.toggle("hidden", !next);
  if (!next) return;
  els.nextSessionTitle.textContent = next.topic;
  els.nextSessionMeta.textContent = `${formatScheduleDate(next.date)} · ${formatTimeRange(next)}`;
  updateCountdown();
}

function updateCountdown() {
  const next = getNextSession();
  if (!next || els.nextSessionCard.classList.contains("hidden")) return;
  const diff = sessionStart(next).getTime() - Date.now();
  if (diff <= 0) {
    els.nextSessionCountdown.innerHTML = `<div><b>${t("Live")}</b><span>${t("now")}</span></div>`;
    return;
  }
  const days = Math.floor(diff / 86400000);
  const hours = Math.floor((diff % 86400000) / 3600000);
  const minutes = Math.floor((diff % 3600000) / 60000);
  const seconds = Math.floor((diff % 60000) / 1000);
  const parts = days > 0
    ? [[days, t("days")], [hours, t("hrs")], [minutes, t("min")]]
    : [[hours, t("hrs")], [minutes, t("min")], [seconds, t("sec")]];
  els.nextSessionCountdown.innerHTML = parts.map(([value, label]) => `<div><b>${String(value).padStart(2, "0")}</b><span>${label}</span></div>`).join("");
}

function calendarButtons(item) {
  if (!sessionStart(item)) return "";
  return `<div class="calendar-actions">
    <a class="recording-link" href="${escapeHtml(googleCalendarUrl(item))}" target="_blank" rel="noreferrer">+ Google Calendar</a>
    <button class="recording-link" type="button" data-ics="${item.id}">+ ${t("Apple / Outlook")}</button>
  </div>`;
}

function sessionDescription(item) {
  const meeting = state.settings.meeting || {};
  return [item.notes, meeting.url ? `Join: ${meeting.url}` : ""].filter(Boolean).join("\n\n");
}

function icsStamp(date) {
  const pad = value => String(value).padStart(2, "0");
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}T${pad(date.getHours())}${pad(date.getMinutes())}00`;
}

function utcStamp(date) {
  return date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

function googleCalendarUrl(item) {
  const brand = state.settings.landing?.brandName || "Morning report";
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: `${brand}: ${item.topic}`,
    dates: `${utcStamp(sessionStart(item))}/${utcStamp(sessionEnd(item))}`,
    details: sessionDescription(item),
    location: state.settings.meeting?.url || ""
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

function icsEscape(value) {
  return String(value || "").replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\;");
}

function buildIcs(items) {
  const brand = state.settings.landing?.brandName || "Morning report";
  const events = items.filter(sessionStart).map(item => [
    "BEGIN:VEVENT",
    `UID:${item.id}@${location.hostname || "rounds"}`,
    `DTSTAMP:${utcStamp(new Date())}`,
    `DTSTART:${utcStamp(sessionStart(item))}`,
    `DTEND:${utcStamp(sessionEnd(item))}`,
    `SUMMARY:${icsEscape(`${brand}: ${item.topic}`)}`,
    `DESCRIPTION:${icsEscape(sessionDescription(item))}`,
    state.settings.meeting?.url ? `URL:${icsEscape(state.settings.meeting.url)}` : "",
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    `DESCRIPTION:${icsEscape(item.topic)} starts in 15 minutes`,
    "TRIGGER:-PT15M",
    "END:VALARM",
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    `DESCRIPTION:${icsEscape(item.topic)} is tomorrow`,
    "TRIGGER:-P1D",
    "END:VALARM",
    "END:VEVENT"
  ].filter(Boolean).join("\r\n"));
  return ["BEGIN:VCALENDAR", "VERSION:2.0", `PRODID:-//${icsEscape(brand)}//EN`, "CALSCALE:GREGORIAN", "METHOD:PUBLISH", ...events, "END:VCALENDAR"].join("\r\n");
}

function downloadIcs(items, filename) {
  if (!items.length) return showToast(t("There are no upcoming sessions to add."));
  const blob = new Blob([buildIcs(items)], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
  showToast(t("Calendar file ready. Open it to add the reminder to your calendar."));
}

/* ------------------------------------------------------------------
   Training
------------------------------------------------------------------ */
function lessonsFor(programId) {
  return state.lessons.filter(lesson => lesson.program_id === programId)
    .sort((a, b) => a.sort_order - b.sort_order || new Date(a.created_at) - new Date(b.created_at));
}

function isLessonDone(lessonId, userId = currentUser?.id) {
  return state.progress.some(entry => entry.lesson_id === lessonId && entry.user_id === userId);
}

function programProgress(programId, userId = currentUser?.id) {
  const lessons = lessonsFor(programId);
  const done = lessons.filter(lesson => isLessonDone(lesson.id, userId)).length;
  return { done, total: lessons.length, percent: lessons.length ? Math.round((done / lessons.length) * 100) : 0 };
}

function visiblePrograms() {
  if (currentUser?.role === "admin") return state.programs;
  return state.programs.filter(program => program.active !== false && (program.audience === "all" || program.audience === currentUser?.role));
}

function renderTraining() {
  if (state.selectedProgramId && state.programs.some(program => program.id === state.selectedProgramId)) {
    renderProgramDetail(state.selectedProgramId);
    return;
  }
  state.selectedProgramId = null;
  els.trainingOverview.classList.remove("hidden");
  els.trainingDetail.classList.add("hidden");
  const programs = visiblePrograms();
  const progressList = programs.map(program => programProgress(program.id));
  const completed = progressList.filter(item => item.total && item.done === item.total).length;
  const inProgress = progressList.filter(item => item.done > 0 && item.done < item.total).length;
  const lessonsDone = progressList.reduce((sum, item) => sum + item.done, 0);
  const minutes = programs.flatMap(program => lessonsFor(program.id)).filter(lesson => isLessonDone(lesson.id)).reduce((sum, lesson) => sum + (lesson.duration_minutes || 0), 0);
  els.trainingStats.innerHTML = [
    [programs.length, t("Programs available")],
    [inProgress, t("In progress")],
    [completed, t("Completed")],
    [lessonsDone, t("Lessons finished")],
    [`${Math.round(minutes / 6) / 10} ${t("h")}`, t("Learning time")]
  ].map(([value, label]) => `<div class="stat"><b>${value}</b><span>${label}</span></div>`).join("");

  if (!state.trainingReady) {
    els.trainingPrograms.innerHTML = `<div class="empty-state">${t("Training programs will appear here soon.")}</div>`;
    return;
  }
  els.trainingPrograms.innerHTML = programs.length ? programs.map(program => {
    const progress = programProgress(program.id);
    const cover = safeUrl(program.cover_url);
    return `<button class="program-card" type="button" data-open-program="${program.id}">
      <div class="program-cover" style="${cover ? `background-image: url('${escapeHtml(cover)}')` : ""}">${cover ? "" : escapeHtml(getInitials(program.title.replace(/[^\p{L}\p{N}\s]/gu, " ")))}</div>
      <div class="program-body">
        <div>${program.level ? `<span class="tag">${escapeHtml(program.level)}</span>` : ""}${program.active === false ? ` <span class="tag">${t("Draft")}</span>` : ""}</div>
        <strong>${escapeHtml(program.title)}</strong>
        <p class="hint">${escapeHtml((program.summary || "").slice(0, 140))}</p>
        <div class="progress-bar"><i style="width: ${progress.percent}%"></i></div>
        <div class="progress-meta"><span>${progress.done}/${progress.total} ${t("lessons")}</span><span>${progress.total && progress.done === progress.total ? `${t("Completed")} ✓` : `${progress.percent}%`}</span></div>
      </div>
    </button>`;
  }).join("") : `<div class="empty-state">${t("No training programs yet.")}</div>`;
  els.trainingPrograms.querySelectorAll("[data-open-program]").forEach(button => button.addEventListener("click", () => {
    state.selectedProgramId = button.dataset.openProgram;
    els.lessonList.innerHTML = "";
    renderTraining();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }));
}

function renderProgramDetail(programId) {
  const program = state.programs.find(entry => entry.id === programId);
  if (!program) return;
  els.trainingOverview.classList.add("hidden");
  els.trainingDetail.classList.remove("hidden");
  const progress = programProgress(programId);
  els.programLevel.textContent = program.level || t("Program");
  els.programTitle.textContent = program.title;
  els.programSummary.textContent = program.summary || "";
  els.programRing.style.setProperty("--value", progress.percent);
  els.programPercent.textContent = `${progress.percent}%`;
  els.programCertificate.classList.toggle("hidden", !(progress.total && progress.done === progress.total));

  const lessons = lessonsFor(programId);
  const openLessons = new Set([...els.lessonList.querySelectorAll("details[open]")].map(node => node.dataset.lesson));
  const firstOpen = lessons.find(lesson => !isLessonDone(lesson.id))?.id;
  els.lessonList.innerHTML = lessons.length ? lessons.map((lesson, index) => {
    const done = isLessonDone(lesson.id);
    const video = renderVideo(lesson.video_url);
    const resource = safeUrl(lesson.resource_url);
    const open = lesson.id === state.focusLessonId || (openLessons.size ? openLessons.has(lesson.id) : lesson.id === firstOpen);
    return `<details class="lesson ${done ? "done" : ""}" data-lesson="${lesson.id}" ${open ? "open" : ""}>
      <summary>
        <span class="lesson-num">${done ? "✓" : index + 1}</span>
        <span><strong>${escapeHtml(lesson.title)}</strong><br><small class="hint">${lesson.duration_minutes ? `${lesson.duration_minutes} ${t("min")}` : ""}</small></span>
        <span class="tag">${done ? t("Done") : t("To do")}</span>
      </summary>
      <div class="lesson-content">
        ${video}
        ${lesson.body ? `<p>${escapeHtml(lesson.body)}</p>` : ""}
        ${resource ? `<a class="recording-link" href="${escapeHtml(resource)}" target="_blank" rel="noreferrer">${t("Open")} ${escapeHtml(lesson.resource_name || t("resource"))}</a>` : ""}
        <div><button class="btn ${done ? "secondary" : ""}" type="button" data-toggle-lesson="${lesson.id}">${done ? t("Mark as not done") : t("Mark as complete")}</button></div>
      </div>
    </details>`;
  }).join("") : `<div class="empty-state">${t("Lessons will be added soon.")}</div>`;
  els.lessonList.querySelectorAll("[data-toggle-lesson]").forEach(button => button.addEventListener("click", () => toggleLesson(button.dataset.toggleLesson)));
}

async function toggleLesson(lessonId) {
  const done = isLessonDone(lessonId);
  const programId = state.lessons.find(lesson => lesson.id === lessonId)?.program_id;
  const before = programProgress(programId);
  const request = done
    ? supabase.from("training_progress").delete().eq("user_id", currentUser.id).eq("lesson_id", lessonId)
    : supabase.from("training_progress").insert({ user_id: currentUser.id, lesson_id: lessonId });
  const { error } = await request;
  if (error) return showToast(friendlyError(error));
  if (done) state.progress = state.progress.filter(entry => !(entry.lesson_id === lessonId && entry.user_id === currentUser.id));
  else {
    state.progress.push({ user_id: currentUser.id, lesson_id: lessonId, completed_at: new Date().toISOString() });
    logActivity("lesson_completed", { title: state.lessons.find(lesson => lesson.id === lessonId)?.title || "" });
  }
  const after = programProgress(programId);
  state.focusLessonId = done ? lessonId : lessonsFor(programId).find(lesson => !isLessonDone(lesson.id))?.id || null;
  if (!done) els.lessonList.querySelector(`[data-lesson="${lessonId}"]`)?.removeAttribute("open");
  renderTraining();
  const focus = state.focusLessonId && els.lessonList.querySelector(`[data-lesson="${state.focusLessonId}"]`);
  if (focus && !done) focus.scrollIntoView({ behavior: "smooth", block: "nearest" });
  state.focusLessonId = null;
  if (after.total && after.done === after.total && before.done !== before.total) {
    showToast(t("Program completed! Your certificate is ready."));
  }
}

function renderVideo(url) {
  const safe = safeUrl(url);
  if (!safe) return "";
  const youtube = safe.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{6,})/);
  if (youtube) return `<div class="video-embed"><iframe src="https://www.youtube-nocookie.com/embed/${youtube[1]}" title="Lesson video" allow="accelerometer; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe></div>`;
  const vimeo = safe.match(/vimeo\.com\/(\d+)/);
  if (vimeo) return `<div class="video-embed"><iframe src="https://player.vimeo.com/video/${vimeo[1]}" title="Lesson video" allow="fullscreen; picture-in-picture" allowfullscreen></iframe></div>`;
  if (/\.(mp4|webm|mov)(\?|$)/i.test(safe)) return `<div class="video-embed"><video src="${escapeHtml(safe)}" controls playsinline></video></div>`;
  return `<a class="recording-link" href="${escapeHtml(safe)}" target="_blank" rel="noreferrer">${t("Watch video")}</a>`;
}

function openCertificate() {
  const program = state.programs.find(entry => entry.id === state.selectedProgramId);
  if (!program) return;
  const lessons = lessonsFor(program.id);
  const dates = state.progress.filter(entry => entry.user_id === currentUser.id && lessons.some(lesson => lesson.id === entry.lesson_id)).map(entry => new Date(entry.completed_at));
  const finished = dates.length ? new Date(Math.max(...dates)) : new Date();
  const brand = state.settings.landing?.brandName || "";
  const minutes = lessons.reduce((sum, lesson) => sum + (lesson.duration_minutes || 0), 0);
  const win = window.open("", "_blank");
  if (!win) return showToast(t("Allow pop-ups to open the certificate."));
  logActivity("certificate_opened", { title: program.title });
  win.document.write(`<!doctype html><html lang="${currentLang}" dir="${currentDir()}"><head><meta charset="utf-8"><title>${t("Certificate")} – ${escapeHtml(program.title)}</title>
  <style>
    @page { size: landscape; margin: 0; }
    body { margin: 0; font-family: Georgia, "Times New Roman", serif; background: #f3f1ea; display: grid; place-items: center; min-height: 100vh; }
    .cert { width: 1000px; max-width: 94vw; aspect-ratio: 1.414; background: #fff; border: 14px solid #0f3a36; outline: 3px solid #c9902c; outline-offset: -26px; padding: 70px; box-sizing: border-box; text-align: center; display: grid; align-content: center; gap: 14px; }
    .brand { font-family: system-ui, sans-serif; letter-spacing: 4px; text-transform: uppercase; color: #0f766e; font-weight: 800; font-size: 14px; }
    h1 { margin: 0; font-size: 46px; color: #14211f; }
    .lead { color: #657371; font-size: 18px; margin: 0; }
    .name { font-size: 40px; color: #0f3a36; border-bottom: 2px solid #c9902c; padding-bottom: 6px; justify-self: center; min-width: 60%; margin: 6px 0; }
    .program { font-size: 24px; font-style: italic; color: #14211f; margin: 0; }
    .meta { display: flex; justify-content: space-around; margin-top: 30px; font-family: system-ui, sans-serif; color: #657371; font-size: 13px; }
    .meta b { display: block; color: #14211f; font-size: 15px; }
    .print { position: fixed; top: 16px; right: 16px; font: 700 14px system-ui; background: #0f766e; color: #fff; border: 0; border-radius: 8px; padding: 10px 16px; cursor: pointer; }
    @media print { .print { display: none; } body { background: #fff; } .cert { max-width: none; width: 100%; height: 100vh; aspect-ratio: auto; } }
  </style></head><body>
  <button class="print" onclick="window.print()">${t("Print / Save as PDF")}</button>
  <div class="cert">
    <div class="brand">${escapeHtml(brand)}</div>
    <h1>${t("Certificate of Completion")}</h1>
    <p class="lead">${t("This certifies that")}</p>
    <div class="name">${escapeHtml(currentUser.name)}</div>
    <p class="lead">${t("has successfully completed the training program")}</p>
    <p class="program">${escapeHtml(program.title)}</p>
    <div class="meta">
      <div><b>${new Intl.DateTimeFormat(currentLocale(), { dateStyle: "long" }).format(finished)}</b>${t("Date completed")}</div>
      <div><b>${lessons.length} ${t("lessons")}${minutes ? ` · ${minutes} ${t("min")}` : ""}</b>${t("Program length")}</div>
      <div><b>${escapeHtml([currentUser.discipline, currentUser.university].filter(Boolean).join(", ") || "—")}</b>${t("Participant")}</div>
    </div>
  </div></body></html>`);
  win.document.close();
}

/* ---- Training admin ---- */
function renderTrainingAdmin() {
  if (!state.trainingReady) {
    els.programsAdminList.innerHTML = `<div class="empty-state">${t("Run database update 0003 in Supabase to enable training programs.")}</div>`;
    els.trainingReport.innerHTML = "";
    return;
  }
  els.programsAdminList.innerHTML = state.programs.length ? state.programs.map(program => `
    <article class="editable-row"><div><strong>${escapeHtml(program.title)}</strong> ${program.active === false ? `<span class="tag">Draft</span>` : ""}<p class="hint">${lessonsFor(program.id).length} lessons · ${escapeHtml(program.level || "No level")} · Visible to: ${escapeHtml(audienceLabel(program.audience))}</p></div>
    <div class="row-actions"><button class="btn small" type="button" data-lessons-program="${program.id}">${t("Lessons")}</button><button class="btn secondary small" type="button" data-edit-program="${program.id}">${t("Edit")}</button><button class="btn warn small" type="button" data-remove-program="${program.id}">${t("Remove")}</button></div></article>`).join("") : `<div class="empty-state">${t("No programs yet. Create the first one above.")}</div>`;
  els.programsAdminList.querySelectorAll("[data-lessons-program]").forEach(button => button.addEventListener("click", () => openLessonsAdmin(button.dataset.lessonsProgram)));
  els.programsAdminList.querySelectorAll("[data-edit-program]").forEach(button => button.addEventListener("click", () => editProgram(button.dataset.editProgram)));
  els.programsAdminList.querySelectorAll("[data-remove-program]").forEach(button => button.addEventListener("click", () => confirmDelete("training_programs", button.dataset.removeProgram, "this program and all its lessons")));

  if (state.adminProgramId && state.programs.some(program => program.id === state.adminProgramId)) renderLessonsAdmin();
  else els.lessonsAdmin.classList.add("hidden");

  const learners = state.users.filter(user => user.status === "approved");
  if (!state.programs.length || !learners.length) {
    els.trainingReport.innerHTML = `<div class="empty-state">${t("Progress will appear here once people start learning.")}</div>`;
    return;
  }
  els.trainingReport.innerHTML = `<table class="table"><thead><tr><th>Person</th>${state.programs.map(program => `<th>${escapeHtml(program.title)}</th>`).join("")}</tr></thead><tbody>${learners.map(user => `<tr><td>${escapeHtml(user.name)}<br><small class="hint">${escapeHtml(getRoleLabel(user.role))}</small></td>${state.programs.map(program => {
    const progress = programProgress(program.id, user.id);
    return `<td>${progress.total ? `${progress.percent}%<div class="progress-bar" style="margin-top: 4px;"><i style="width: ${progress.percent}%"></i></div>` : "—"}</td>`;
  }).join("")}</tr>`).join("")}</tbody></table>`;
}

function audienceLabel(value) {
  return { all: "Everyone", user: "Clinicians", presenter: "Presenters", admin: "Admins only" }[value] || "Everyone";
}

async function saveProgram(event) {
  event.preventDefault();
  const payload = {
    title: els.programTitleInput.value.trim(),
    summary: els.programSummaryInput.value.trim(),
    level: els.programLevelInput.value.trim(),
    audience: els.programAudience.value,
    cover_url: els.programCoverData.value || "",
    sort_order: Number(els.programOrder.value) || 0,
    active: els.programActive.checked
  };
  if (els.programId.value) payload.id = els.programId.value;
  else payload.created_by = currentUser.id;
  const { data, error } = await supabase.from("training_programs").upsert(payload).select().single();
  if (error) return showToast(friendlyError(error));
  const isNew = !els.programId.value;
  clearProgramForm();
  await refresh();
  if (isNew && data) openLessonsAdmin(data.id);
  showToast(isNew ? t("Program created. Now add lessons.") : t("Program saved."));
}

function editProgram(id) {
  const program = state.programs.find(entry => entry.id === id);
  if (!program) return;
  els.programId.value = program.id;
  els.programTitleInput.value = program.title || "";
  els.programSummaryInput.value = program.summary || "";
  els.programLevelInput.value = program.level || "";
  els.programAudience.value = program.audience || "all";
  els.programCoverData.value = program.cover_url || "";
  els.programOrder.value = program.sort_order || 0;
  els.programActive.checked = program.active !== false;
  els.programTitleInput.focus();
}

function clearProgramForm() {
  els.programForm.reset();
  els.programId.value = "";
  els.programCoverData.value = "";
  els.programActive.checked = true;
}

function openLessonsAdmin(programId) {
  state.adminProgramId = programId;
  clearLessonForm();
  renderLessonsAdmin();
  els.lessonsAdmin.scrollIntoView({ behavior: "smooth", block: "start" });
}

function renderLessonsAdmin() {
  const program = state.programs.find(entry => entry.id === state.adminProgramId);
  if (!program) return;
  els.lessonsAdmin.classList.remove("hidden");
  els.lessonsAdminTitle.textContent = `Lessons — ${program.title}`;
  const lessons = lessonsFor(program.id);
  if (!els.lessonId.value) els.lessonOrder.value = lessons.length ? Math.max(...lessons.map(lesson => lesson.sort_order || 0)) + 1 : 1;
  els.lessonsAdminList.innerHTML = lessons.length ? lessons.map((lesson, index) => `
    <article class="editable-row"><div><strong>${index + 1}. ${escapeHtml(lesson.title)}</strong><p class="hint">${lesson.duration_minutes || 0} min${lesson.video_url ? " · Video" : ""}${lesson.resource_url ? " · Resource" : ""}</p></div>
    <div class="row-actions"><button class="btn secondary small" type="button" data-edit-lesson="${lesson.id}">${t("Edit")}</button><button class="btn warn small" type="button" data-remove-lesson="${lesson.id}">${t("Remove")}</button></div></article>`).join("") : `<div class="empty-state">${t("No lessons yet.")}</div>`;
  els.lessonsAdminList.querySelectorAll("[data-edit-lesson]").forEach(button => button.addEventListener("click", () => editLesson(button.dataset.editLesson)));
  els.lessonsAdminList.querySelectorAll("[data-remove-lesson]").forEach(button => button.addEventListener("click", () => confirmDelete("training_lessons", button.dataset.removeLesson, "this lesson")));
}

async function saveLesson(event) {
  event.preventDefault();
  if (!state.adminProgramId) return;
  const payload = {
    program_id: state.adminProgramId,
    title: els.lessonTitle.value.trim(),
    body: els.lessonBody.value.trim(),
    video_url: els.lessonVideo.value.trim(),
    resource_url: els.lessonResourceUrl.value.trim() || els.lessonResourceData.value || "",
    resource_name: els.lessonResourceName.value || "",
    duration_minutes: Math.max(0, Number(els.lessonDuration.value) || 0),
    sort_order: Number(els.lessonOrder.value) || 0
  };
  if (els.lessonId.value) payload.id = els.lessonId.value;
  const { error } = await supabase.from("training_lessons").upsert(payload);
  if (error) return showToast(friendlyError(error));
  clearLessonForm();
  await refresh();
  showToast(t("Lesson saved."));
}

function editLesson(id) {
  const lesson = state.lessons.find(entry => entry.id === id);
  if (!lesson) return;
  els.lessonId.value = lesson.id;
  els.lessonTitle.value = lesson.title || "";
  els.lessonBody.value = lesson.body || "";
  els.lessonVideo.value = lesson.video_url || "";
  els.lessonResourceUrl.value = lesson.resource_url || "";
  els.lessonResourceData.value = "";
  els.lessonResourceName.value = lesson.resource_name || "";
  els.lessonDuration.value = lesson.duration_minutes || 0;
  els.lessonOrder.value = lesson.sort_order || 0;
  els.lessonTitle.focus();
}

function clearLessonForm() {
  els.lessonForm.reset();
  els.lessonId.value = "";
  els.lessonResourceData.value = "";
  els.lessonResourceName.value = "";
}

async function uploadProgramCover() {
  const url = await uploadFile(await enhanceImage(els.programCover.files[0], "training"), "public-images", "training");
  if (url) {
    els.programCoverData.value = url;
    showToast(t("Cover uploaded. Save the program to apply it."));
  }
}

async function uploadLessonResource() {
  const file = els.lessonResourceFile.files[0];
  const url = await uploadFile(file, "presenter-slides", "training");
  if (url) {
    els.lessonResourceData.value = url;
    els.lessonResourceUrl.value = url;
    els.lessonResourceName.value = file.name;
    showToast(t("File uploaded. Save the lesson to attach it."));
  }
}

/* ------------------------------------------------------------------
   Helpers
------------------------------------------------------------------ */
async function refresh() {
  await loadSharedData();
  renderAll();
}

async function confirmDelete(table, id, label) {
  if (!window.confirm(`Remove ${label}? This cannot be undone.`)) return;
  await deleteRow(table, id);
}

function safeUrl(value) {
  const text = String(value || "").trim();
  if (!text) return "";
  try {
    const url = new URL(text, window.location.href);
    return ["http:", "https:"].includes(url.protocol) ? url.href : "";
  } catch {
    return "";
  }
}

function friendlyError(error) {
  const message = error?.message || t("Something went wrong.");
  if (/relation .* does not exist|schema cache/i.test(message)) return t("This feature needs the latest database update. Please contact the administrator.");
  if (/row-level security|permission denied/i.test(message)) return t("You do not have permission to do that.");
  return message;
}

function formatRelative(value) {
  const date = new Date(value);
  const diff = (Date.now() - date.getTime()) / 1000;
  const rtf = new Intl.RelativeTimeFormat(currentLocale(), { numeric: "auto" });
  if (diff < 60) return rtf.format(0, "second");
  if (diff < 3600) return rtf.format(-Math.floor(diff / 60), "minute");
  if (diff < 86400) return rtf.format(-Math.floor(diff / 3600), "hour");
  if (diff < 604800) return rtf.format(-Math.floor(diff / 86400), "day");
  return new Intl.DateTimeFormat(currentLocale(), { month: "short", day: "numeric", year: "numeric" }).format(date);
}

/* ------------------------------------------------------------------
   Admin shortcuts
------------------------------------------------------------------ */
function openAdminSection(sectionId, focusEl) {
  showView("admin");
  document.querySelector(`[data-admin-section="${sectionId}"]`)?.click();
  window.setTimeout(() => focusEl?.focus(), 300);
}

/* ------------------------------------------------------------------
   Password reset
------------------------------------------------------------------ */

function showAuthPanel(panel) {
  const panels = { signin: els.loginForm, signup: els.signupForm, forgot: els.forgotForm, reset: els.resetForm, pending: els.pendingNotice };
  for (const [name, node] of Object.entries(panels)) node.classList.toggle("hidden", name !== panel);
  document.querySelector(".auth-tabs")?.classList.toggle("hidden", panel === "forgot" || panel === "reset");
  document.querySelectorAll(".auth-tabs [data-auth-tab]").forEach(button => {
    button.classList.toggle("active", button.dataset.authTab === panel);
  });
}

async function sendResetLink(event) {
  event.preventDefault();
  const submit = els.forgotForm.querySelector("button[type=submit]");
  submit.disabled = true;
  const email = els.forgotEmail.value.trim();
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/` });
  submit.disabled = false;
  if (error) return showToast(error.message);
  els.forgotForm.reset();
  showPendingNotice("reset-sent");
}

async function saveNewPassword(event) {
  event.preventDefault();
  if (els.resetPassword.value !== els.resetPassword2.value) return showToast(t("The two passwords do not match."));
  const { data, error } = await supabase.auth.updateUser({ password: els.resetPassword.value });
  if (error) return showToast(error.message);
  recoveryMode = false;
  els.resetForm.reset();
  history.replaceState(null, "", window.location.pathname);
  showToast(t("Password changed."));
  if (data?.user) await hydrateSession(data.user);
}

/* ------------------------------------------------------------------
   Image enhancement on upload
------------------------------------------------------------------ */
const IMAGE_TARGETS = {
  landing: { min: 1920, max: 2560 },
  training: { min: 1200, max: 1600 },
  people: { min: 600, max: 800 },
  profiles: { min: 600, max: 800 }
};

async function enhanceImage(file, purpose) {
  if (!file || !/^image\/(jpeg|png|webp|heic|heif|bmp)$/i.test(file.type)) return file;
  const target = IMAGE_TARGETS[purpose] || { min: 1200, max: 2000 };
  let bitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    return file;
  }
  const longEdge = Math.max(bitmap.width, bitmap.height);
  let scale = 1;
  if (longEdge > target.max) scale = target.max / longEdge;
  else if (longEdge < target.min) scale = Math.min(2, target.min / longEdge);
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);

  // Resize in steps of at most 2x for smoother, cleaner results.
  let source = bitmap;
  let currentW = bitmap.width;
  let currentH = bitmap.height;
  while (currentW !== width || currentH !== height) {
    const nextW = scale < 1 ? Math.max(width, Math.round(currentW / 2)) : Math.min(width, currentW * 2);
    const nextH = scale < 1 ? Math.max(height, Math.round(currentH / 2)) : Math.min(height, currentH * 2);
    const step = document.createElement("canvas");
    step.width = nextW;
    step.height = nextH;
    const stepCtx = step.getContext("2d");
    stepCtx.imageSmoothingEnabled = true;
    stepCtx.imageSmoothingQuality = "high";
    stepCtx.drawImage(source, 0, 0, nextW, nextH);
    source = step;
    currentW = nextW;
    currentH = nextH;
  }

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(source, 0, 0, width, height);

  const hasAlpha = /png|webp/i.test(file.type) && imageHasTransparency(ctx, width, height);
  // Stronger sharpening when the picture was enlarged.
  sharpen(ctx, width, height, scale > 1.2 ? 0.6 : 0.35);

  const type = hasAlpha ? "image/png" : "image/jpeg";
  const blob = await new Promise(resolve => canvas.toBlob(resolve, type, 0.92));
  if (!blob) return file;
  const name = file.name.replace(/\.[^.]+$/, "") + (hasAlpha ? ".png" : ".jpg");
  return new File([blob], name, { type });
}

function imageHasTransparency(ctx, width, height) {
  const data = ctx.getImageData(0, 0, width, height).data;
  for (let i = 3; i < data.length; i += 4 * 16) if (data[i] < 250) return true;
  return false;
}

// Unsharp mask: original + amount * (original - blurred), 3x3 kernel.
function sharpen(ctx, width, height, amount) {
  const image = ctx.getImageData(0, 0, width, height);
  const src = image.data;
  const out = new Uint8ClampedArray(src);
  const row = width * 4;
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * row + x * 4;
      for (let c = 0; c < 3; c++) {
        const k = i + c;
        const blur = (src[k - row - 4] + 2 * src[k - row] + src[k - row + 4]
          + 2 * src[k - 4] + 4 * src[k] + 2 * src[k + 4]
          + src[k + row - 4] + 2 * src[k + row] + src[k + row + 4]) / 16;
        out[k] = src[k] + amount * (src[k] - blur);
      }
    }
  }
  image.data.set(out);
  ctx.putImageData(image, 0, 0);
}

/* ------------------------------------------------------------------
   Home page picture slider
------------------------------------------------------------------ */

function heroImagesOf(landing) {
  const list = Array.isArray(landing?.heroImages) ? landing.heroImages.filter(Boolean) : [];
  if (list.length) return list;
  return landing?.heroImage ? [landing.heroImage] : [];
}

function renderHeroSlider(landing) {
  const images = heroImagesOf(landing).map(safeUrl).filter(Boolean);
  const signature = images.join("|");
  els.heroSlider.classList.toggle("hidden", images.length === 0);
  els.heroSlider.classList.toggle("single", images.length < 2);
  if (els.heroSlider.dataset.signature !== signature) {
    els.heroSlider.dataset.signature = signature;
    heroIndex = 0;
    const alt = escapeHtml(landing.heroHeadline || landing.brandName || "");
    els.heroSlides.innerHTML = images.map((src, index) => `
      <figure class="hero-slide ${index === 0 ? "active" : ""}" data-hero-index="${index}" style="margin: 0;">
        <div class="hero-slide-bg" style="background-image: url('${escapeHtml(src)}')"></div>
        <img src="${escapeHtml(src)}" alt="${alt}" ${index === 0 ? "" : 'loading="lazy"'} decoding="async">
      </figure>`).join("");
    els.heroDots.innerHTML = images.map((_, index) => `<button type="button" class="${index === 0 ? "active" : ""}" data-hero-dot="${index}" aria-label="Show picture ${index + 1}"></button>`).join("");
  }
  restartHeroTimer(landing);
}

function showHeroSlide(index) {
  const slides = els.heroSlides.querySelectorAll(".hero-slide");
  if (!slides.length) return;
  heroIndex = (index + slides.length) % slides.length;
  slides.forEach((slide, i) => slide.classList.toggle("active", i === heroIndex));
  els.heroDots.querySelectorAll("button").forEach((dot, i) => dot.classList.toggle("active", i === heroIndex));
}

function restartHeroTimer(landing = state.settings.landing) {
  window.clearInterval(heroTimer);
  const seconds = Number(landing?.heroInterval ?? 6);
  const count = els.heroSlides.querySelectorAll(".hero-slide").length;
  const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  if (count < 2 || !seconds || reduce) return;
  heroTimer = window.setInterval(() => {
    if (!heroPaused && !document.hidden && !els.loginView.classList.contains("hidden")) showHeroSlide(heroIndex + 1);
  }, seconds * 1000);
}

function openLightbox(src, alt = "") {
  els.lightboxImage.src = src;
  els.lightboxImage.alt = alt;
  els.lightbox.classList.remove("hidden");
}

function closeLightbox() {
  els.lightbox.classList.add("hidden");
  els.lightboxImage.removeAttribute("src");
}

function renderHeroImagesAdmin(landing) {
  const images = heroImagesOf(landing);
  els.heroImagesAdmin.innerHTML = images.length ? images.map((src, index) => `
    <div class="hero-thumb">
      <img src="${escapeHtml(safeUrl(src))}" alt="Picture ${index + 1}">
      <div class="row-actions">
        <span>
          <button class="btn secondary small" type="button" data-hero-move="${index}" data-dir="-1" ${index === 0 ? "disabled" : ""} aria-label="Move earlier">←</button>
          <button class="btn secondary small" type="button" data-hero-move="${index}" data-dir="1" ${index === images.length - 1 ? "disabled" : ""} aria-label="Move later">→</button>
        </span>
        <button class="btn warn small" type="button" data-hero-remove="${index}">${t("Remove")}</button>
      </div>
    </div>`).join("") : `<div class="empty-state hero-thumb-empty">${t("No pictures yet. Use “+ Add pictures”.")}</div>`;
  els.adminLandingHeroInterval.value = String(landing.heroInterval ?? 6);
}

function readLandingForm() {
  const current = state.settings.landing || {};
  const images = heroImagesOf(current);
  return {
    ...current,
    brandName: els.adminLandingBrandName.value.trim(),
    brandTagline: els.adminLandingBrandTagline.value.trim(),
    loginHeadline: els.adminLandingLoginHeadline.value.trim(),
    loginLead: els.adminLandingLoginLead.value.trim(),
    heroBadge: els.adminLandingHeroBadge.value.trim(),
    heroHeadline: els.adminLandingHeroHeadline.value.trim(),
    heroImages: images,
    heroImage: images[0] || "",
    heroInterval: Number(els.adminLandingHeroInterval.value),
    copyright: els.adminLandingCopyright.value.trim(),
    metrics: readLandingMetricsFromAdmin(),
    cards: readLandingCardsFromAdmin()
  };
}

async function setHeroImages(images) {
  state.settings.landing = { ...readLandingForm(), heroImages: images, heroImage: images[0] || "" };
  renderLanding();
  await saveSettings();
}

async function uploadLandingHero() {
  const files = [...(els.adminLandingHeroImage.files || [])];
  if (!files.length) return;
  const added = [];
  for (const [index, file] of files.entries()) {
    showToast(`${t("Optimizing pictures…")} ${index + 1}/${files.length}`);
    const url = await uploadFile(await enhanceImage(file, "landing"), "public-images", "landing");
    if (url) added.push(url);
  }
  els.adminLandingHeroImage.value = "";
  if (!added.length) return;
  await setHeroImages([...heroImagesOf(state.settings.landing), ...added]);
}

/* ------------------------------------------------------------------
   Home page design: styles, free text boxes, theme, copyright
------------------------------------------------------------------ */

function cleanColor(value) {
  return /^#[0-9a-f]{6}$/i.test(String(value || "")) ? value : "";
}

function cleanStyle(style = {}) {
  const num = (value, min, max) => {
    const n = Number(value);
    return Number.isFinite(n) && value !== "" && value !== null ? Math.min(max, Math.max(min, n)) : null;
  };
  return {
    font: FONT_STACKS[style.font] ? style.font : "",
    size: num(style.size, 10, 120),
    bold: style.bold === true ? true : style.bold === false ? false : null,
    italic: style.italic === true,
    align: ["left", "center", "right"].includes(style.align) ? style.align : "",
    color: cleanColor(style.color),
    fill: style.fill === "none" ? "none" : cleanColor(style.fill),
    radius: num(style.radius, 0, 40),
    hidden: style.hidden === true
  };
}

function applyElementStyle(el, raw, { text = true, box = true } = {}) {
  const st = cleanStyle(raw);
  if (box) {
    if (st.fill === "none") {
      el.style.background = "transparent";
      el.style.borderColor = "transparent";
    } else if (st.fill) {
      el.style.background = st.fill;
      el.style.backgroundImage = "none";
    } else {
      el.style.background = "";
      el.style.borderColor = "";
    }
    el.style.borderRadius = st.radius === null ? "" : `${st.radius}px`;
  }
  if (text) {
    el.style.fontFamily = st.font ? FONT_STACKS[st.font] : "";
    el.style.fontSize = st.size ? `${st.size}px` : "";
    el.style.fontWeight = st.bold === null ? "" : st.bold ? "800" : "400";
    el.style.fontStyle = st.italic ? "italic" : "";
    el.style.textAlign = st.align;
    el.style.color = st.color;
    el.style.webkitTextFillColor = st.color ? st.color : "";
    if (st.color) el.style.backgroundImage = "none";
    else if (!st.fill) el.style.backgroundImage = "";
  }
  el.classList.toggle("is-hidden-el", st.hidden);
}

function formatCopyright(template, brand) {
  return String(template || "").replaceAll("{year}", String(new Date().getFullYear())).replaceAll("{name}", brand || "");
}

function defaultCopyright(landing) {
  return `© {year} ${landing.brandName || ""}. All rights reserved.`;
}

function applyLandingDesign(landing, { editing = false } = {}) {
  const styles = landing.styles && typeof landing.styles === "object" ? landing.styles : {};
  const copyright = landing.copyright ?? defaultCopyright(landing);
  els.landingFooterName.textContent = editing ? copyright : formatCopyright(copyright, landing.brandName);
  els.appCopyright.textContent = formatCopyright(copyright, landing.brandName);
  if (els.appCopyrightMobile) els.appCopyrightMobile.textContent = els.appCopyright.textContent;

  els.loginView.querySelectorAll("[data-edit-key]").forEach(el => {
    const key = el.dataset.editKey;
    const isBox = el.hasAttribute("data-edit-box");
    applyElementStyle(el, styles[key], { text: true, box: !isBox && !el.closest("[data-edit-box]") });
  });
  els.loginView.querySelectorAll("[data-edit-box]").forEach(el => {
    if (el.classList.contains("free-box")) return;
    applyElementStyle(el, styles[el.dataset.editBox], { text: true, box: true });
  });

  renderFreeBoxes(landing, editing);

  const theme = landing.theme || {};
  const bg1 = cleanColor(theme.bg1);
  const bg2 = cleanColor(theme.bg2);
  els.loginView.style.background = bg1 && bg2 ? `linear-gradient(160deg, ${bg1}, ${bg2})` : bg1 || bg2 || "";
  const accent = cleanColor(theme.accent);
  els.loginView.style.setProperty("--lp-accent", accent || "");
  els.loginView.style.setProperty("--lp-accent-dark", accent || "");
  els.loginView.style.fontFamily = FONT_STACKS[theme.font] || "";
  els.loginView.classList.toggle("plain-headline", theme.gradient === false);
}

function renderFreeBoxes(landing, editing) {
  const boxes = Array.isArray(landing.boxes) ? landing.boxes : [];
  els.landingBoxes.innerHTML = "";
  for (const box of boxes) {
    const el = document.createElement("div");
    el.className = "free-box";
    el.dataset.freeBox = box.id;
    el.dataset.editBox = `box:${box.id}`;
    el.dir = "auto";
    const x = Math.min(98, Math.max(0, Number(box.x) || 0));
    const y = Math.min(98, Math.max(0, Number(box.y) || 0));
    const w = Math.min(100, Math.max(4, Number(box.w) || 25));
    const h = Math.min(900, Math.max(24, Number(box.h) || 60));
    el.style.left = `${x}%`;
    el.style.top = `${y}%`;
    el.style.width = `${w}%`;
    el.style.minHeight = `${h}px`;
    el.style.zIndex = String(Math.min(999, Math.max(1, Number(box.z) || 1)));
    const text = document.createElement("div");
    text.className = "free-box-text";
    text.textContent = String(box.text || "");
    el.appendChild(text);
    applyElementStyle(el, box.style, { text: true, box: true });
    if (editing) {
      for (const dir of ["nw", "ne", "sw", "se", "e", "w"]) {
        const handle = document.createElement("span");
        handle.className = `handle ${dir}`;
        handle.dataset.handle = dir;
        el.appendChild(handle);
      }
    }
    els.landingBoxes.appendChild(el);
  }
}

/* ---------------- Editor ---------------- */

function startDesigner() {
  if (currentUser?.role !== "admin") return;
  designer.active = true;
  designer.draft = structuredClone(normalizeLanding(state.settings.landing));
  designer.draft.styles ||= {};
  designer.draft.boxes ||= [];
  designer.draft.theme ||= {};
  designer.draft.copyright ??= defaultCopyright(designer.draft);
  designer.undo = [];
  designer.selected = null;
  els.appView.classList.add("hidden");
  els.loginView.classList.remove("hidden");
  els.loginView.classList.add("designing");
  els.designerBar.classList.remove("hidden");
  showAuthPanel("signin");
  renderDesigner();
  window.scrollTo({ top: 0 });
  showDesignerHint("Click any text to edit it. Drag text boxes to move them, pull the corners to resize.");
}

function stopDesigner() {
  designer.active = false;
  deselect();
  els.loginView.classList.remove("designing");
  els.designerBar.classList.add("hidden");
  els.dTheme.classList.add("hidden");
  els.loginView.classList.add("hidden");
  els.appView.classList.remove("hidden");
  renderLanding();
  showView("admin");
  document.querySelector('[data-admin-section="landingAdmin"]')?.click();
}

async function saveDesigner() {
  commitEditingText();
  state.settings.landing = structuredClone(designer.draft);
  els.dSave.disabled = true;
  await saveSettings();
  els.dSave.disabled = false;
  stopDesigner();
}

function cancelDesigner() {
  if (designer.undo.length && !window.confirm("Discard your changes to the home page?")) return;
  stopDesigner();
}

function renderDesigner() {
  const keepKey = designer.selected?.key;
  renderLandingView(designer.draft);
  applyLandingDesign(designer.draft, { editing: true });
  syncThemeControls();
  designer.selected = null;
  if (keepKey) {
    const el = keepKey.startsWith("box:")
      ? els.landingBoxes.querySelector(`[data-edit-box="${keepKey}"]`)
      : els.loginView.querySelector(`[data-edit-key="${keepKey}"]`);
    if (el) select(el, { focusText: false });
  }
  if (!designer.selected) updateFormatBar();
}

function pushUndo() {
  const now = Date.now();
  if (now - (pushUndo.last || 0) < 400) return;
  pushUndo.last = now;
  designer.undo.push(JSON.stringify(designer.draft));
  if (designer.undo.length > 60) designer.undo.shift();
}

function undoDesigner() {
  const last = designer.undo.pop();
  if (!last) return showToast(t("Nothing to undo."));
  designer.draft = JSON.parse(last);
  renderDesigner();
}

function showDesignerHint(text) {
  let hint = document.querySelector(".designer-hint");
  if (!hint) {
    hint = document.createElement("div");
    hint.className = "designer-hint";
    document.body.appendChild(hint);
  }
  hint.textContent = text;
  window.clearTimeout(showDesignerHint.timer);
  hint.style.display = "block";
  showDesignerHint.timer = window.setTimeout(() => { hint.style.display = "none"; }, 5000);
}

/* ---- selection ---- */
function selectionFor(el) {
  if (!el.hasAttribute("data-edit-key") && el.hasAttribute("data-edit-box") && !el.classList.contains("free-box")) {
    return { el, key: el.dataset.editBox, boxKey: el.dataset.editBox, kind: "box", boxEl: el };
  }
  if (el.classList.contains("free-box")) {
    return { el, key: el.dataset.editBox, boxKey: el.dataset.editBox, kind: "free", boxEl: el };
  }
  const key = el.dataset.editKey;
  const boxEl = el.closest("[data-edit-box]") || el;
  return { el, key, boxKey: boxEl.dataset.editBox || key, kind: "text", boxEl };
}

function select(el, { focusText = true } = {}) {
  if (designer.selected?.el === el) return;
  deselect();
  designer.selected = selectionFor(el);
  el.classList.add("is-selected");
  if (designer.selected.boxEl !== el) designer.selected.boxEl.classList.add("is-selected");
  if (designer.selected.kind === "text" && focusText) startTextEdit(el);
  if (designer.selected.kind === "box") showDesignerHint(t("Box selected: change its fill color, corners, font or text color. Click the text inside to edit the words."));
  updateFormatBar();
}

function deselect() {
  commitEditingText();
  els.loginView.querySelectorAll(".is-selected").forEach(node => node.classList.remove("is-selected"));
  designer.selected = null;
  updateFormatBar();
}

function startTextEdit(el) {
  const target = el.classList.contains("free-box") ? el.querySelector(".free-box-text") : el;
  if (!target) return;
  pushUndo();
  try {
    target.contentEditable = "plaintext-only";
  } catch {
    target.contentEditable = "true";
  }
  if (target.contentEditable !== "plaintext-only") target.contentEditable = "true";
  if (el.classList.contains("free-box")) el.classList.add("editing");
  target.focus();
  const range = document.createRange();
  range.selectNodeContents(target);
  range.collapse(false);
  const sel = window.getSelection();
  sel.removeAllRanges();
  sel.addRange(range);
  designer.editing = { el, target };
}

function commitEditingText() {
  const editing = designer.editing;
  if (!editing) return;
  designer.editing = null;
  const text = editing.target.innerText.replace(/\n$/, "");
  editing.target.removeAttribute("contenteditable");
  editing.el.classList.remove("editing");
  setDraftText(editing.el, text);
}

function setDraftText(el, text) {
  const draft = designer.draft;
  if (el.classList.contains("free-box")) {
    const box = draft.boxes.find(item => item.id === el.dataset.freeBox);
    if (box) box.text = text.slice(0, 2000);
    return;
  }
  const key = el.dataset.editKey;
  const value = text.slice(0, 1000);
  let match;
  if ((match = key.match(/^metric:(\d+):(value|label)$/))) draft.metrics[Number(match[1])][match[2]] = value;
  else if ((match = key.match(/^card:(\d+):(title|text)$/))) draft.cards[Number(match[1])][match[2]] = value;
  else draft[key] = value;
}

/* ---- format bar ---- */
function styleOf(key) {
  if (!key) return {};
  if (key.startsWith("box:")) return designer.draft.boxes.find(box => `box:${box.id}` === key)?.style || {};
  return designer.draft.styles[key] || {};
}

function setStyle(key, patch, { rerender = false } = {}) {
  if (!key) return;
  commitEditingText();
  pushUndo();
  if (key.startsWith("box:")) {
    const box = designer.draft.boxes.find(item => `box:${item.id}` === key);
    if (!box) return;
    box.style = { ...(box.style || {}), ...patch };
  } else {
    designer.draft.styles[key] = { ...(designer.draft.styles[key] || {}), ...patch };
  }
  if (rerender) renderDesigner();
  else {
    applyLandingDesign(designer.draft, { editing: true });
    reapplySelectionClasses();
  }
  updateFormatBar();
}

function reapplySelectionClasses() {
  const sel = designer.selected;
  if (!sel) return;
  if (sel.kind === "free") {
    // free boxes were re-rendered; find the new node
    const el = els.landingBoxes.querySelector(`[data-edit-box="${sel.key}"]`);
    if (el) {
      designer.selected = selectionFor(el);
      el.classList.add("is-selected");
    }
  } else {
    sel.el.classList.add("is-selected");
    sel.boxEl.classList.add("is-selected");
  }
}

function labelFor(sel) {
  if (!sel) return t("Click any text or box to edit it");
  if (sel.kind === "free") return t("Text box");
  if (sel.kind === "box") {
    if (sel.key === "authCard") return t("Sign-in card");
    if (/^metric:/.test(sel.key)) return t("Small box");
    return t("Card");
  }
  const key = sel.key;
  if (/^metric:/.test(key)) return t("Small box");
  if (/^card:/.test(key)) return t("Card");
  return t(KEY_LABELS[key] || "Text");
}

function updateFormatBar() {
  const sel = designer.selected;
  els.dFormat.classList.toggle("disabled", !sel);
  els.dSelLabel.textContent = labelFor(sel);
  if (!sel) return;
  const textStyle = cleanStyle(styleOf(sel.key));
  const boxStyle = cleanStyle(styleOf(sel.boxKey));
  const computed = window.getComputedStyle(sel.kind === "free" ? sel.el : sel.el);
  els.dFont.value = textStyle.font || "";
  els.dSize.value = textStyle.size || Math.round(parseFloat(computed.fontSize));
  els.dBold.classList.toggle("on", textStyle.bold === true || (textStyle.bold === null && Number(computed.fontWeight) >= 700));
  els.dItalic.classList.toggle("on", textStyle.italic);
  document.querySelectorAll("[data-align]").forEach(button => button.classList.toggle("on", (textStyle.align || "") === button.dataset.align));
  els.dColor.value = textStyle.color || rgbToHex(computed.color) || "#ffffff";
  els.dFill.value = boxStyle.fill && boxStyle.fill !== "none" ? boxStyle.fill : rgbToHex(window.getComputedStyle(sel.boxEl).backgroundColor) || "#ffffff";
  els.dRadius.value = boxStyle.radius ?? (parseFloat(window.getComputedStyle(sel.boxEl).borderTopLeftRadius) || 0);
  const removable = sel.kind === "free" || /^(metric|card):/.test(sel.key);
  els.dHide.textContent = removable ? t("Delete") : textStyle.hidden ? t("Show") : t("Hide");
  els.dHide.classList.toggle("hidden", sel.key === "authCard");
  els.dFront.classList.toggle("hidden", sel.kind !== "free");
  els.dBack.classList.toggle("hidden", sel.kind !== "free");
}

function rgbToHex(value) {
  const match = String(value || "").match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?/);
  if (!match || (match[4] !== undefined && Number(match[4]) === 0)) return "";
  return `#${[match[1], match[2], match[3]].map(n => Number(n).toString(16).padStart(2, "0")).join("")}`;
}

function deleteOrHideSelected() {
  const sel = designer.selected;
  if (!sel) return;
  let match;
  if (sel.kind === "free") {
    pushUndo();
    designer.draft.boxes = designer.draft.boxes.filter(box => `box:${box.id}` !== sel.key);
    designer.selected = null;
    renderDesigner();
  } else if ((match = sel.key.match(/^(metric|card):(\d+)/))) {
    pushUndo();
    const [, kind, idx] = match;
    const list = kind === "metric" ? designer.draft.metrics : designer.draft.cards;
    list.splice(Number(idx), 1);
    shiftStyleKeys(kind, Number(idx));
    designer.selected = null;
    renderDesigner();
  } else {
    setStyle(sel.key, { hidden: !cleanStyle(styleOf(sel.key)).hidden });
  }
}

function shiftStyleKeys(kind, removed) {
  const styles = designer.draft.styles;
  const next = {};
  for (const [key, value] of Object.entries(styles)) {
    const match = key.match(new RegExp(`^${kind}:(\\d+)(.*)$`));
    if (!match) { next[key] = value; continue; }
    const i = Number(match[1]);
    if (i === removed) continue;
    next[`${kind}:${i > removed ? i - 1 : i}${match[2]}`] = value;
  }
  designer.draft.styles = next;
}

function addFreeBox() {
  pushUndo();
  const canvas = els.landingCanvas.getBoundingClientRect();
  const viewMid = window.innerHeight / 2 - canvas.top;
  const y = Math.min(90, Math.max(2, (viewMid / canvas.height) * 100 - 4));
  const id = crypto.randomUUID().slice(0, 8);
  const z = Math.max(1, ...designer.draft.boxes.map(box => Number(box.z) || 1)) + 1;
  designer.draft.boxes.push({ id, text: "New text", x: 36, y, w: 28, h: 60, z, style: { size: 24, bold: true, color: "#ffffff", fill: "#0f766e", radius: 12, align: "center" } });
  designer.selected = null;
  renderDesigner();
  const el = els.landingBoxes.querySelector(`[data-free-box="${id}"]`);
  if (el) {
    select(el);
    startTextEdit(el);
    document.execCommand?.("selectAll");
  }
}

function addMetric() {
  pushUndo();
  designer.draft.metrics.push({ value: "New", label: "Small box" });
  renderDesigner();
}

function addCard() {
  pushUndo();
  designer.draft.cards.push({ title: "New card", text: "Write the card text here." });
  renderDesigner();
}

function syncThemeControls() {
  const theme = designer.draft.theme || {};
  els.tBg1.value = cleanColor(theme.bg1) || "#0b2421";
  els.tBg2.value = cleanColor(theme.bg2) || "#132d4a";
  els.tAccent.value = cleanColor(theme.accent) || "#0f766e";
  els.tFont.value = FONT_STACKS[theme.font] ? theme.font : "";
  els.tGradient.checked = theme.gradient !== false;
}

function setTheme(patch) {
  commitEditingText();
  pushUndo();
  designer.draft.theme = { ...(designer.draft.theme || {}), ...patch };
  applyLandingDesign(designer.draft, { editing: true });
  reapplySelectionClasses();
}

/* ---- pointer: select, drag, resize ---- */
function onDesignerPointerDown(event) {
  if (!designer.active || event.button !== 0) return;
  if (event.target.closest("#designerBar")) return;
  const freeBox = event.target.closest(".free-box");
  if (freeBox) {
    if (freeBox.classList.contains("editing")) return;
    event.preventDefault();
    select(freeBox, { focusText: false });
    const handle = event.target.closest("[data-handle]")?.dataset.handle || null;
    const box = designer.draft.boxes.find(item => item.id === freeBox.dataset.freeBox);
    const canvas = els.landingCanvas.getBoundingClientRect();
    designer.drag = {
      el: freeBox, box, handle, canvas,
      startX: event.clientX, startY: event.clientY,
      orig: { x: Number(box.x) || 0, y: Number(box.y) || 0, w: Number(box.w) || 25, h: freeBox.offsetHeight },
      moved: false
    };
    freeBox.setPointerCapture?.(event.pointerId);
    return;
  }
  const editable = event.target.closest("[data-edit-key]");
  if (editable && els.loginView.contains(editable)) {
    if (designer.editing?.el === editable) return;
    event.preventDefault();
    select(editable);
    return;
  }
  const boxEl = event.target.closest("[data-edit-box]");
  if (boxEl && els.loginView.contains(boxEl)) {
    event.preventDefault();
    select(boxEl, { focusText: false });
    return;
  }
  if (els.loginView.contains(event.target)) deselect();
}

function onDesignerPointerMove(event) {
  const drag = designer.drag;
  if (!drag) return;
  const dxPx = event.clientX - drag.startX;
  const dyPx = event.clientY - drag.startY;
  if (!drag.moved && Math.abs(dxPx) + Math.abs(dyPx) < 3) return;
  if (!drag.moved) {
    pushUndo();
    drag.moved = true;
  }
  const dx = (dxPx / drag.canvas.width) * 100;
  const dy = (dyPx / drag.canvas.height) * 100;
  const { orig, box, el, handle } = drag;
  if (!handle) {
    box.x = clampPct(orig.x + dx, 0, 100 - orig.w);
    box.y = clampPct(orig.y + dy, 0, 98);
  } else {
    if (handle.includes("e")) box.w = clampPct(orig.w + dx, 4, 100 - orig.x);
    if (handle.includes("w")) {
      const w = clampPct(orig.w - dx, 4, orig.x + orig.w);
      box.x = orig.x + orig.w - w;
      box.w = w;
    }
    if (handle.includes("s")) box.h = Math.max(24, Math.round(orig.h + dyPx));
    if (handle.includes("n")) {
      const h = Math.max(24, Math.round(orig.h - dyPx));
      box.y = clampPct(orig.y + ((orig.h - h) / drag.canvas.height) * 100, 0, 98);
      box.h = h;
    }
  }
  el.style.left = `${box.x}%`;
  el.style.top = `${box.y}%`;
  el.style.width = `${box.w}%`;
  el.style.minHeight = `${box.h || orig.h}px`;
}

function onDesignerPointerUp() {
  designer.drag = null;
}

function clampPct(value, min, max) {
  return Math.round(Math.min(max, Math.max(min, value)) * 10) / 10;
}

function onDesignerDoubleClick(event) {
  if (!designer.active) return;
  const freeBox = event.target.closest(".free-box");
  if (!freeBox) return;
  select(freeBox, { focusText: false });
  startTextEdit(freeBox);
}

function onDesignerKeyDown(event) {
  if (!designer.active) return;
  const mod = event.metaKey || event.ctrlKey;
  if (mod && event.key.toLowerCase() === "z" && !designer.editing) {
    event.preventDefault();
    undoDesigner();
    return;
  }
  if (mod && event.key.toLowerCase() === "s") {
    event.preventDefault();
    saveDesigner();
    return;
  }
  if (designer.editing) {
    if (event.key === "Escape") {
      event.preventDefault();
      commitEditingText();
    } else if (event.key === "Enter" && !event.shiftKey) {
      const key = designer.editing.el.dataset.editKey;
      const multiline = designer.editing.el.classList.contains("free-box") || MULTILINE_KEYS.test(key || "");
      if (!multiline) {
        event.preventDefault();
        commitEditingText();
      }
    }
    return;
  }
  const sel = designer.selected;
  if (!sel) return;
  if (event.key === "Escape") return deselect();
  if (sel.kind === "free" && (event.key === "Delete" || event.key === "Backspace")) {
    event.preventDefault();
    deleteOrHideSelected();
    return;
  }
  if (sel.kind === "free" && event.key.startsWith("Arrow")) {
    event.preventDefault();
    const box = designer.draft.boxes.find(item => `box:${item.id}` === sel.key);
    if (!box) return;
    pushUndo();
    const step = event.shiftKey ? 2 : 0.5;
    if (event.key === "ArrowLeft") box.x = clampPct(box.x - step, 0, 100 - box.w);
    if (event.key === "ArrowRight") box.x = clampPct(box.x + step, 0, 100 - box.w);
    if (event.key === "ArrowUp") box.y = clampPct(box.y - step, 0, 98);
    if (event.key === "ArrowDown") box.y = clampPct(box.y + step, 0, 98);
    sel.el.style.left = `${box.x}%`;
    sel.el.style.top = `${box.y}%`;
  }
}

function bindDesigner() {
  els.openDesigner.addEventListener("click", startDesigner);
  els.dSave.addEventListener("click", saveDesigner);
  els.dCancel.addEventListener("click", cancelDesigner);
  els.dUndo.addEventListener("click", undoDesigner);
  els.dAddBox.addEventListener("click", addFreeBox);
  els.dAddMetric.addEventListener("click", addMetric);
  els.dAddCard.addEventListener("click", addCard);
  els.dThemeBtn.addEventListener("click", () => {
    els.dTheme.classList.toggle("hidden");
    els.dThemeBtn.classList.toggle("on", !els.dTheme.classList.contains("hidden"));
  });
  els.dFont.addEventListener("change", () => setStyle(designer.selected?.key, { font: els.dFont.value }));
  els.dSize.addEventListener("change", () => setStyle(designer.selected?.key, { size: Number(els.dSize.value) || null }));
  els.dBold.addEventListener("click", () => setStyle(designer.selected?.key, { bold: !els.dBold.classList.contains("on") }));
  els.dItalic.addEventListener("click", () => setStyle(designer.selected?.key, { italic: !els.dItalic.classList.contains("on") }));
  document.querySelectorAll("[data-align]").forEach(button => button.addEventListener("click", () => setStyle(designer.selected?.key, { align: button.dataset.align })));
  els.dColor.addEventListener("input", () => setStyle(designer.selected?.key, { color: els.dColor.value }));
  els.dFill.addEventListener("input", () => setStyle(designer.selected?.boxKey, { fill: els.dFill.value }));
  els.dNoFill.addEventListener("click", () => setStyle(designer.selected?.boxKey, { fill: "none" }));
  els.dRadius.addEventListener("input", () => setStyle(designer.selected?.boxKey, { radius: Number(els.dRadius.value) }));
  els.dReset.addEventListener("click", () => {
    const sel = designer.selected;
    if (!sel) return;
    pushUndo();
    if (sel.kind === "free") {
      const box = designer.draft.boxes.find(item => `box:${item.id}` === sel.key);
      if (box) box.style = { size: 24, bold: true, color: "#ffffff", fill: "#0f766e", radius: 12, align: "center" };
    } else {
      delete designer.draft.styles[sel.key];
      if (sel.boxKey !== sel.key) delete designer.draft.styles[sel.boxKey];
    }
    renderDesigner();
  });
  els.dHide.addEventListener("click", deleteOrHideSelected);
  els.dFront.addEventListener("click", () => {
    const sel = designer.selected;
    const box = sel && designer.draft.boxes.find(item => `box:${item.id}` === sel.key);
    if (!box) return;
    pushUndo();
    box.z = Math.max(...designer.draft.boxes.map(item => Number(item.z) || 1)) + 1;
    renderDesigner();
  });
  els.dBack.addEventListener("click", () => {
    const sel = designer.selected;
    const box = sel && designer.draft.boxes.find(item => `box:${item.id}` === sel.key);
    if (!box) return;
    pushUndo();
    designer.draft.boxes.forEach(item => { item.z = (Number(item.z) || 1) + 1; });
    box.z = 1;
    renderDesigner();
  });
  els.tBg1.addEventListener("input", () => setTheme({ bg1: els.tBg1.value, bg2: els.tBg2.value }));
  els.tBg2.addEventListener("input", () => setTheme({ bg1: els.tBg1.value, bg2: els.tBg2.value }));
  els.tAccent.addEventListener("input", () => setTheme({ accent: els.tAccent.value }));
  els.tFont.addEventListener("change", () => setTheme({ font: els.tFont.value }));
  els.tGradient.addEventListener("change", () => setTheme({ gradient: els.tGradient.checked }));
  els.tReset.addEventListener("click", () => {
    pushUndo();
    designer.draft.theme = {};
    renderDesigner();
  });
  // Keep the format bar's own clicks from stealing the text selection.
  els.designerBar.addEventListener("pointerdown", event => {
    if (event.target.closest("button")) event.preventDefault();
  });
  document.addEventListener("pointerdown", onDesignerPointerDown, true);
  document.addEventListener("pointermove", onDesignerPointerMove);
  document.addEventListener("pointerup", onDesignerPointerUp);
  document.addEventListener("dblclick", onDesignerDoubleClick);
  document.addEventListener("keydown", onDesignerKeyDown);
  els.loginView.addEventListener("click", event => {
    if (designer.active && event.target.closest("a, button, form") && !event.target.closest("#designerBar")) event.preventDefault();
  }, true);
}

/* ------------------------------------------------------------------
   Activity log (written by everyone, readable by the owner only)
------------------------------------------------------------------ */

function logActivity(kind, detail = {}) {
  if (!currentUser || !state.activityReady) return;
  supabase.from("activity_log").insert({ user_id: currentUser.id, kind, detail }).then(({ error }) => {
    if (error) console.warn("activity log", error.message);
  });
}

function logView(name) {
  if (name === lastViewLogged) return;
  lastViewLogged = name;
  logActivity("view", { page: name });
}

function subscribeToActivity() {
  if (activityChannel || !currentUser?.isOwner) return;
  activityChannel = supabase
    .channel("owner-activity")
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "activity_log" }, payload => {
      const row = payload.new;
      if (!row) return;
      state.activity.unshift(row);
      if (state.activity.length > 2000) state.activity.length = 2000;
      if (ALERT_KINDS.has(row.kind) && row.user_id !== currentUser.id) {
        state.unseenAlerts += 1;
        const who = personName(row.user_id);
        const message = `${who}: ${t(ACTIVITY_LABELS[row.kind] || row.kind)}`;
        showToast(message);
        if ("Notification" in window && Notification.permission === "granted") {
          new Notification(t("Screenshot alert"), { body: message });
        }
      }
      renderActivityBadge();
      if (!els.activityView.classList.contains("hidden")) renderActivity();
    })
    .subscribe();
  if ("Notification" in window && Notification.permission === "default") Notification.requestPermission();
}

function personName(userId) {
  return state.users.find(user => user.id === userId)?.name || t("Unknown");
}

function renderActivityBadge() {
  els.activityBadge.textContent = state.unseenAlerts > 9 ? "9+" : String(state.unseenAlerts);
  els.activityBadge.classList.toggle("hidden", !state.unseenAlerts);
}

function filteredActivity() {
  const person = els.activityPerson.value;
  const kind = els.activityKind.value;
  return state.activity.filter(row =>
    (person === "all" ? row.user_id !== currentUser.id : person === "me" ? true : row.user_id === person)
    && (kind === "all" || (kind === "alerts" ? ALERT_KINDS.has(row.kind) : row.kind === kind))
  );
}

function activityDetail(row) {
  const d = row.detail || {};
  const pages = { report: "Morning report", updates: "Updates", training: "Training", projects: "Projects", profile: "My profile", presenter: "My presentation", admin: "Admin console", activity: "Activity" };
  if (row.kind === "view") return t(pages[d.page] || d.page || "");
  if (d.page && !d.title && !d.method) return t(pages[d.page] || d.page);
  if (d.title) return d.title;
  if (d.method) return `${d.method}${d.page ? ` — ${t(pages[d.page] || d.page)}` : ""}`;
  return "";
}

function renderActivity() {
  if (!currentUser?.isOwner) return;
  const currentPerson = els.activityPerson.value || "all";
  const currentKind = els.activityKind.value || "all";
  const people = state.users.filter(user => user.id !== currentUser.id).sort((a, b) => a.name.localeCompare(b.name));
  els.activityPerson.innerHTML = `<option value="all">${t("Everyone except me")}</option><option value="me">${t("Everyone")}</option>` + people.map(user => `<option value="${user.id}">${escapeHtml(user.name)}</option>`).join("");
  els.activityPerson.value = [...els.activityPerson.options].some(o => o.value === currentPerson) ? currentPerson : "all";
  els.activityKind.innerHTML = `<option value="all">${t("All activity")}</option><option value="alerts">⚠ ${t("Screenshot and copy alerts")}</option>` + Object.entries(ACTIVITY_LABELS).map(([key, label]) => `<option value="${key}">${t(label)}</option>`).join("");
  els.activityKind.value = currentKind;

  if (!state.activityReady) {
    els.activityStats.innerHTML = "";
    els.activityTable.innerHTML = `<div class="empty-state">${t("Run database update 0004 in Supabase to turn on the activity log.")}</div>`;
    return;
  }
  const others = state.activity.filter(row => row.user_id !== currentUser.id);
  const dayAgo = Date.now() - 86400000;
  const weekAgo = Date.now() - 7 * 86400000;
  const activeToday = new Set(others.filter(row => new Date(row.created_at) > dayAgo).map(row => row.user_id)).size;
  const signInsWeek = others.filter(row => row.kind === "sign_in" && new Date(row.created_at) > weekAgo).length;
  const alertsWeek = others.filter(row => ALERT_KINDS.has(row.kind) && new Date(row.created_at) > weekAgo).length;
  const lessonsWeek = others.filter(row => row.kind === "lesson_completed" && new Date(row.created_at) > weekAgo).length;
  els.activityStats.innerHTML = [
    [activeToday, t("Active in the last 24 h")],
    [signInsWeek, t("Sign-ins this week")],
    [lessonsWeek, t("Lessons completed this week")],
    [alertsWeek, t("Screenshot alerts this week")]
  ].map(([value, label], i) => `<div class="stat"${i === 3 && value ? ' style="border-color:#fca5a5;background:#fff5f5"' : ""}><b>${value}</b><span>${label}</span></div>`).join("");

  const rows = filteredActivity().slice(0, 500);
  els.activityTable.innerHTML = rows.length ? `<table class="table"><thead><tr><th>${t("Time")}</th><th>${t("Person")}</th><th>${t("Action")}</th><th>${t("Details")}</th></tr></thead><tbody>${rows.map(row => {
    const alert = ALERT_KINDS.has(row.kind);
    return `<tr class="${alert ? "alert-row" : ""}"><td>${escapeHtml(formatDate(row.created_at))}</td><td>${escapeHtml(personName(row.user_id))}</td><td><span class="activity-kind ${alert ? "alert" : ""}">${escapeHtml(t(ACTIVITY_LABELS[row.kind] || row.kind))}</span></td><td>${escapeHtml(activityDetail(row))}</td></tr>`;
  }).join("")}</tbody></table>` : `<div class="empty-state">${t("No activity yet.")}</div>`;
}

function exportActivityCsv() {
  const rows = filteredActivity();
  const quote = value => `"${String(value ?? "").replaceAll('"', '""')}"`;
  const lines = [["time", "person", "email", "action", "details"].join(",")].concat(rows.map(row => {
    const user = state.users.find(u => u.id === row.user_id);
    return [row.created_at, user?.name || "", user?.email || "", row.kind, activityDetail(row)].map(quote).join(",");
  }));
  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `activity-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/* ------------------------------------------------------------------
   Ongoing projects
------------------------------------------------------------------ */

function isInterested(projectId) {
  return state.projectInterest.some(row => row.project_id === projectId && row.user_id === currentUser?.id);
}

function renderProjects() {
  const filter = state.projectFilter || "all";
  document.querySelectorAll("[data-project-filter]").forEach(button => button.classList.toggle("active", button.dataset.projectFilter === filter));
  if (!state.projectsReady) {
    els.projectsList.innerHTML = `<div class="empty-state">${t("Projects will appear here soon.")}</div>`;
    return;
  }
  const items = state.projects
    .filter(p => currentUser?.role === "admin" || p.active !== false)
    .filter(p => filter === "all" || (filter === "help" && p.needs_help) || (filter === "open" && !["published", "paused"].includes(p.status)) || (filter === "done" && p.status === "published"));
  els.projectsList.innerHTML = items.length ? items.map(p => {
    const link = safeUrl(p.link_url);
    const interested = isInterested(p.id);
    const count = state.projectInterest.filter(row => row.project_id === p.id).length;
    const tags = String(p.tags || "").split(",").map(tag => tag.trim()).filter(Boolean);
    return `<article class="project-card">
      <div class="meta-row"><span class="status-pill ${escapeHtml(p.status)}">${escapeHtml(t(PROJECT_STATUS[p.status] || p.status))}</span>${p.active === false ? `<span class="tag">${t("Hidden")}</span>` : ""}${tags.map(tag => `<span class="tag">${escapeHtml(tag)}</span>`).join("")}</div>
      <h4 dir="auto">${escapeHtml(p.title)}</h4>
      ${p.summary ? `<p class="hint" dir="auto" style="white-space: pre-wrap;">${escapeHtml(p.summary)}</p>` : ""}
      <div><div class="progress-bar"><i style="width: ${Math.max(0, Math.min(100, Number(p.progress) || 0))}%"></i></div><div class="progress-meta"><span>${t("Progress")}</span><span>${Number(p.progress) || 0}%</span></div></div>
      <div class="project-people" dir="auto">${p.lead_name ? `<b>${t("Lead")}:</b> ${escapeHtml(p.lead_name)}<br>` : ""}${p.team ? `<b>${t("Team")}:</b> ${escapeHtml(p.team)}` : ""}</div>
      ${p.needs_help ? `<div class="help-banner" dir="auto">🙋 ${t("Looking for help")}${p.help_text ? `: ${escapeHtml(p.help_text)}` : ""}</div>` : ""}
      <div class="actions" style="justify-content: flex-start;">
        <button class="btn ${interested ? "secondary" : ""} small" type="button" data-interest="${p.id}">${interested ? `✓ ${t("You're interested")}` : t("I'm interested")}</button>
        ${link ? `<a class="btn secondary small" href="${escapeHtml(link)}" target="_blank" rel="noreferrer">${t("Open link")}</a>` : ""}
        ${currentUser?.role === "admin" && count ? `<span class="hint">${count} ${t("interested")}</span>` : ""}
      </div>
    </article>`;
  }).join("") : `<div class="empty-state">${t("No projects yet.")}</div>`;
  els.projectsList.querySelectorAll("[data-interest]").forEach(button => button.addEventListener("click", () => toggleInterest(button.dataset.interest)));
}

async function toggleInterest(projectId) {
  const was = isInterested(projectId);
  const request = was
    ? supabase.from("project_interest").delete().eq("project_id", projectId).eq("user_id", currentUser.id)
    : supabase.from("project_interest").insert({ project_id: projectId, user_id: currentUser.id });
  const { error } = await request;
  if (error) return showToast(friendlyError(error));
  if (was) state.projectInterest = state.projectInterest.filter(row => !(row.project_id === projectId && row.user_id === currentUser.id));
  else {
    state.projectInterest.push({ project_id: projectId, user_id: currentUser.id });
    logActivity("project_interest", { title: state.projects.find(p => p.id === projectId)?.title || "" });
    showToast(t("Thanks! The project team will see that you're interested."));
  }
  renderProjects();
}

function renderProjectsAdmin() {
  if (!state.projectsReady) {
    els.projectsAdminList.innerHTML = `<div class="empty-state">${t("Run database update 0004 in Supabase to turn on projects.")}</div>`;
    return;
  }
  els.projectsAdminList.innerHTML = state.projects.length ? state.projects.map(p => {
    const names = state.projectInterest.filter(row => row.project_id === p.id).map(row => personName(row.user_id));
    return `<article class="editable-row"><div><span class="status-pill ${escapeHtml(p.status)}">${escapeHtml(t(PROJECT_STATUS[p.status] || p.status))}</span> <strong>${escapeHtml(p.title)}</strong><p class="hint">${Number(p.progress) || 0}% · ${escapeHtml(p.lead_name || "")}${names.length ? `<br>${t("Interested")}: ${names.map(escapeHtml).join(", ")}` : ""}</p></div>
    <div class="row-actions"><button class="btn secondary small" type="button" data-edit-project="${p.id}">${t("Edit")}</button><button class="btn warn small" type="button" data-remove-project="${p.id}">${t("Remove")}</button></div></article>`;
  }).join("") : `<div class="empty-state">${t("No projects yet.")}</div>`;
  els.projectsAdminList.querySelectorAll("[data-edit-project]").forEach(button => button.addEventListener("click", () => editProject(button.dataset.editProject)));
  els.projectsAdminList.querySelectorAll("[data-remove-project]").forEach(button => button.addEventListener("click", () => confirmDelete("projects", button.dataset.removeProject, t("this project"))));
}

async function saveProject(event) {
  event.preventDefault();
  const payload = {
    title: els.projectTitle.value.trim(),
    status: els.projectStatus.value,
    summary: els.projectSummary.value.trim(),
    lead_name: els.projectLead.value.trim(),
    team: els.projectTeam.value.trim(),
    progress: Math.max(0, Math.min(100, Number(els.projectProgress.value) || 0)),
    tags: els.projectTags.value.trim(),
    link_url: els.projectLink.value.trim(),
    sort_order: Number(els.projectOrder.value) || 0,
    needs_help: els.projectNeedsHelp.checked,
    help_text: els.projectHelp.value.trim(),
    active: els.projectActive.checked
  };
  if (els.projectId.value) payload.id = els.projectId.value;
  else payload.created_by = currentUser.id;
  const { error } = await supabase.from("projects").upsert(payload);
  if (error) return showToast(friendlyError(error));
  clearProjectForm();
  await refresh();
  showToast(t("Saved."));
}

function editProject(id) {
  const p = state.projects.find(item => item.id === id);
  if (!p) return;
  els.projectId.value = p.id;
  els.projectTitle.value = p.title || "";
  els.projectStatus.value = p.status || "active";
  els.projectSummary.value = p.summary || "";
  els.projectLead.value = p.lead_name || "";
  els.projectTeam.value = p.team || "";
  els.projectProgress.value = p.progress || 0;
  els.projectTags.value = p.tags || "";
  els.projectLink.value = p.link_url || "";
  els.projectOrder.value = p.sort_order || 0;
  els.projectNeedsHelp.checked = Boolean(p.needs_help);
  els.projectHelp.value = p.help_text || "";
  els.projectActive.checked = p.active !== false;
  els.projectTitle.focus();
}

function clearProjectForm() {
  els.projectForm.reset();
  els.projectId.value = "";
  els.projectActive.checked = true;
}

/* ------------------------------------------------------------------
   Content protection for speakers and attendees
------------------------------------------------------------------ */

function protectionSettings() {
  const protect = state.settings.access?.protect || {};
  return { watermark: protect.watermark !== false, blurOnLeave: protect.blurOnLeave === true };
}

function isProtectedUser() {
  return Boolean(currentUser && currentUser.role !== "admin");
}

function applyProtection() {
  const on = isProtectedUser();
  const settings = protectionSettings();
  document.body.classList.toggle("protected", on);
  els.watermark.classList.toggle("hidden", !on || !settings.watermark);
  els.protectFooter.classList.toggle("hidden", !on);
  if (!on) {
    document.body.classList.remove("blur-guard");
    return;
  }
  const landing = state.settings.landing || {};
  const copyright = formatCopyright(landing.copyright ?? defaultCopyright(landing), landing.brandName);
  els.protectFooter.textContent = `${copyright} — ${t("Confidential. Screenshots and recordings are not permitted.")}`;
  if (settings.watermark) {
    const key = `${currentUser.name}|${currentUser.email}|${copyright}`;
    if (els.watermark.dataset.key !== key) {
      els.watermark.dataset.key = key;
      els.watermark.style.backgroundImage = `url("${watermarkTile([currentUser.name, currentUser.email, new Date().toLocaleDateString(currentLocale()), copyright])}")`;
    }
  }
}

function watermarkTile(lines) {
  const canvas = document.createElement("canvas");
  canvas.width = 420;
  canvas.height = 260;
  const ctx = canvas.getContext("2d");
  ctx.translate(210, 130);
  ctx.rotate(-Math.PI / 7);
  ctx.textAlign = "center";
  ctx.fillStyle = "#0b2421";
  lines.filter(Boolean).forEach((line, i) => {
    ctx.font = i === 0 ? "700 18px Inter, Vazirmatn, sans-serif" : "600 13px Inter, Vazirmatn, sans-serif";
    ctx.fillText(String(line).slice(0, 60), 0, -24 + i * 22);
  });
  return canvas.toDataURL("image/png");
}

function protectionAlert(kind, method) {
  if (!isProtectedUser()) return;
  els.protectShield.classList.remove("hidden");
  window.clearTimeout(shieldTimer);
  shieldTimer = window.setTimeout(() => els.protectShield.classList.add("hidden"), 2500);
  if (Date.now() - lastAlertAt < 3000) return;
  lastAlertAt = Date.now();
  logActivity(kind, { method, page: lastViewLogged });
}

/* ---- Install as an app (home-screen icon) ---- */
let installPrompt = null;

function isInstalledApp() {
  return window.matchMedia?.("(display-mode: standalone)").matches || window.navigator.standalone === true;
}

function isIos() {
  return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

function renderInstallButton() {
  if (!els.installAppBtn) return;
  els.installAppBtn.classList.toggle("hidden", isInstalledApp() || !(installPrompt || isIos()));
}

function setupInstallApp() {
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(() => {}));
  }
  window.addEventListener("beforeinstallprompt", event => {
    event.preventDefault();
    installPrompt = event;
    renderInstallButton();
  });
  window.addEventListener("appinstalled", () => {
    installPrompt = null;
    renderInstallButton();
    showToast(t("NephroRounds was added to your home screen."));
    logActivity("app_installed", { title: "home screen app" });
  });
  els.installAppBtn?.addEventListener("click", async () => {
    if (installPrompt) {
      const promptEvent = installPrompt;
      installPrompt = null;
      promptEvent.prompt();
      try { await promptEvent.userChoice; } catch { /* dismissed */ }
      renderInstallButton();
      return;
    }
    els.installHelpText.textContent = isIos()
      ? t("In Safari, tap the Share button (the square with an arrow), then choose “Add to Home Screen” and tap Add.")
      : t("Open your browser menu (⋮), then choose “Install app” or “Add to Home screen”.");
    els.installHelp.classList.remove("hidden");
  });
  els.installHelpClose?.addEventListener("click", () => els.installHelp.classList.add("hidden"));
  els.installHelp?.addEventListener("click", event => { if (event.target === els.installHelp) els.installHelp.classList.add("hidden"); });
  renderInstallButton();
}

function bindProtection() {
  document.addEventListener("keydown", event => {
    if (!isProtectedUser()) return;
    const key = event.key || "";
    const lower = key.toLowerCase();
    const macShot = event.metaKey && event.shiftKey && ["3", "4", "5", "6", "s"].includes(lower);
    const winShot = key === "PrintScreen" || (event.metaKey && event.shiftKey && lower === "s");
    if (macShot || winShot) {
      protectionAlert("screenshot_attempt", key === "PrintScreen" ? "Print Screen key" : `Shortcut ${event.metaKey ? "Cmd/Win" : "Ctrl"}+Shift+${key.toUpperCase()}`);
    } else if ((event.metaKey || event.ctrlKey) && lower === "p") {
      event.preventDefault();
      protectionAlert("print_attempt", "Print shortcut");
    }
  }, true);
  document.addEventListener("keyup", event => {
    if (!isProtectedUser() || event.key !== "PrintScreen") return;
    protectionAlert("screenshot_attempt", "Print Screen key");
    navigator.clipboard?.writeText?.("").catch(() => {});
  }, true);
  window.addEventListener("beforeprint", () => protectionAlert("print_attempt", "Print"));
  document.addEventListener("copy", event => {
    if (!isProtectedUser()) return;
    const target = event.target;
    if (target?.closest?.("input, textarea, [contenteditable]")) return;
    event.preventDefault();
    protectionAlert("copy_attempt", "Copy");
  });
  document.addEventListener("contextmenu", event => {
    if (isProtectedUser() && event.target.closest?.(".main img, .main video, .hero-slide, .slide-viewer")) event.preventDefault();
  });
  document.addEventListener("dragstart", event => {
    if (isProtectedUser() && event.target.tagName === "IMG") event.preventDefault();
  });
  window.addEventListener("blur", () => {
    if (!isProtectedUser() || !protectionSettings().blurOnLeave) return;
    window.setTimeout(() => {
      if (document.activeElement?.tagName === "IFRAME") return;
      document.body.classList.add("blur-guard");
    }, 0);
  });
  window.addEventListener("focus", () => document.body.classList.remove("blur-guard"));
}

/* ---- access settings (admin) ---- */
function renderAccessSettings() {
  const access = state.settings.access || {};
  if (document.activeElement !== els.autoApproveDomains) els.autoApproveDomains.value = (access.autoApproveDomains || []).join(", ");
  const protect = protectionSettings();
  els.protectWatermark.checked = protect.watermark;
  els.protectBlur.checked = protect.blurOnLeave;
}

async function saveAccessSettings(event) {
  event.preventDefault();
  const domains = els.autoApproveDomains.value.split(/[,\s]+/).map(d => d.trim().toLowerCase().replace(/^@/, "")).filter(d => /^[a-z0-9.-]+\.[a-z]{2,}$/.test(d));
  state.settings.access = {
    ...(state.settings.access || {}),
    autoApproveDomains: [...new Set(domains)],
    protect: { watermark: els.protectWatermark.checked, blurOnLeave: els.protectBlur.checked }
  };
  await saveSettings();
}

// Username sign-in: the database returns the email only with the right password
// (migration 0006). Older databases fall back to the previous lookup.
async function lookupEmailForLogin(username, password) {
  const { data, error } = await supabase.rpc("email_for_login", { lookup: username, pass: password });
  if (!error) return data || "";
  return lookupEmailForUsername(username);
}

async function isUsernameTaken(username) {
  const { data, error } = await supabase.rpc("username_taken", { lookup: username });
  if (!error) return Boolean(data);
  return Boolean(await lookupEmailForUsername(username));
}

async function lookupEmailForUsername(username) {
  const { data, error } = await supabase.rpc("email_for_username", { lookup: username });
  if (!error) return data || "";
  // Fallback for databases where migration 0002 has not been applied yet.
  const fallback = await supabase.from("profiles").select("email").eq("username", username).maybeSingle();
  return fallback.data?.email || "";
}

async function loadPublicLanding() {
  const { data, error } = await supabase.rpc("public_landing");
  if (error || !data || !Object.keys(data).length) return;
  state.settings.landing = normalizeLanding(data);
  renderLanding();
}

function setAuthTab(tab) {
  showAuthPanel(tab === "signup" ? "signup" : "signin");
}

function showPendingNotice(status) {
  showAuthPanel("pending");
  if (status === "reset-sent") {
    els.pendingTitle.textContent = t("Check your email");
    els.pendingText.textContent = t("If an account exists for that email, a link to choose a new password is on its way. The link opens this page.");
  } else if (status === "rejected") {
    els.pendingTitle.textContent = t("Access not available");
    els.pendingText.textContent = t("This account does not have access. Please contact the organizers if you think this is a mistake.");
  } else if (status === "confirm-email") {
    els.pendingTitle.textContent = t("Check your email");
    els.pendingText.textContent = t("We sent you a confirmation link. After confirming, your account will be reviewed by the organizers.");
  } else {
    els.pendingTitle.textContent = t("Waiting for approval");
    els.pendingText.textContent = t("Your account was created and is waiting for approval. You can sign in once an organizer approves it.");
  }
}

async function signUp(event) {
  event.preventDefault();
  const submit = els.signupForm.querySelector("button[type=submit]");
  submit.disabled = true;
  try {
    const username = els.signupUsername.value.trim().toLowerCase();
    const taken = await isUsernameTaken(username);
    if (taken) {
      showToast(t("That username is already taken."));
      return;
    }
    const { data, error } = await supabase.auth.signUp({
      email: els.signupEmail.value.trim(),
      password: els.signupPassword.value,
      options: {
        data: {
          full_name: els.signupFullName.value.trim(),
          username,
          discipline: els.signupDiscipline.value.trim(),
          university: els.signupUniversity.value.trim()
        }
      }
    });
    if (error) {
      showToast(error.message);
      return;
    }
    els.signupForm.reset();
    if (data.session) await supabase.auth.signOut();
    showPendingNotice(data.session ? "pending" : "confirm-email");
  } finally {
    submit.disabled = false;
  }
}

function showToast(message) {
  els.toast.textContent = t(message);
  els.toast.classList.add("show");
  window.clearTimeout(showToast.timer);
  showToast.timer = window.setTimeout(() => els.toast.classList.remove("show"), 3000);
}
