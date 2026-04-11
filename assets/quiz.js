(function () {
  var form = document.getElementById("branding-quiz-form");
  if (!form) return;
  var feedback = document.getElementById("branding-quiz-feedback");
  var panels = Array.prototype.slice.call(form.querySelectorAll(".bq-panel"));
  var footer = form.querySelector("[data-footer]");
  var backButton = form.querySelector('[data-action="back"]');
  var nextButton = form.querySelector('[data-action="next"]');
  var submitButton = form.querySelector("[data-submit]");
  var sourceHelpWrap = form.querySelector("[data-source-help]");
  var sourceBriefFile = form.querySelector('input[name="source_brief_file"]');
  var sourceBriefText = form.querySelector('textarea[name="source_brief_text"]');
  var layoutFile = form.querySelector('input[name="layout_file"]');
  var contactGrid = form.querySelector("[data-contact-grid]");
  var consentWrap = form.querySelector("[data-consent-wrap]");
  var telegramFieldWrap = form.querySelector("[data-telegram-field]");
  var emailFieldWrap = form.querySelector("[data-email-field]");
  var phoneField = form.querySelector('input[name="phone"]');
  var telegramField = form.querySelector('input[name="telegram"]');
  var emailField = form.querySelector('input[name="email"]');
  var consentField = form.querySelector('input[name="consent"]');
  var servicesInputs = Array.prototype.slice.call(form.querySelectorAll('input[name="services[]"]'));
  var extraServiceInputs = Array.prototype.slice.call(form.querySelectorAll('input[name="extra_services[]"]'));
  var sourceInputs = Array.prototype.slice.call(form.querySelectorAll('input[name="source_type"]'));
  var productInputs = Array.prototype.slice.call(form.querySelectorAll('input[name="product_type"]'));
  var volumeInputs = Array.prototype.slice.call(form.querySelectorAll('input[name="volume"]'));
  var layoutInputs = Array.prototype.slice.call(form.querySelectorAll('input[name="layout_type"]'));
  var deadlineInputs = Array.prototype.slice.call(form.querySelectorAll('input[name="deadline"]'));
  var channelInputs = Array.prototype.slice.call(form.querySelectorAll('input[name="contact_channel"]'));
  var previewMode = form.getAttribute("data-preview-mode") === "true";
  var radioGroups = ["source_type", "product_type", "volume", "layout_type", "deadline"];
  var currentStepId = "source";
  var autoAdvanceTimer = null;
  var AUTO_ADVANCE_DELAY = 140;
  var SERVICE_KEYS = {
    logo: "Нанести логотип на изделие",
    marking: "Промаркировать продукцию",
    packaging: "Изготовить ложементы или упаковку",
    passport: "Подготовить паспорт изделия",
    privateBrand: "Изготовить продукцию под вашим брендом",
    solution: "Подобрать лучшее решение под задачу"
  };

  function getCheckedValues(name) { return Array.prototype.slice.call(form.querySelectorAll('input[name="' + name + '"]:checked')).map(function (field) { return field.value; }); }
  function getCheckedValue(name) { var field = form.querySelector('input[name="' + name + '"]:checked'); return field ? field.value : ""; }
  function hasService(serviceName) { return getCheckedValues("services[]").indexOf(serviceName) !== -1; }
  function intersectsServices(serviceNames) { var selected = getCheckedValues("services[]"); return serviceNames.some(function (serviceName) { return selected.indexOf(serviceName) !== -1; }); }
  function requiresProductStep() { return intersectsServices([SERVICE_KEYS.logo, SERVICE_KEYS.marking]); }
  function requiresVolumeStep() { return intersectsServices([SERVICE_KEYS.logo, SERVICE_KEYS.marking, SERVICE_KEYS.packaging, SERVICE_KEYS.passport, SERVICE_KEYS.privateBrand]); }
  function requiresLayoutStep() { return hasService(SERVICE_KEYS.logo); }
  function requiresDeadlineStep() { return intersectsServices([SERVICE_KEYS.logo, SERVICE_KEYS.marking, SERVICE_KEYS.packaging, SERVICE_KEYS.passport, SERVICE_KEYS.privateBrand, SERVICE_KEYS.solution]); }
  function requiresExtrasStep() { return intersectsServices([SERVICE_KEYS.logo, SERVICE_KEYS.marking, SERVICE_KEYS.packaging, SERVICE_KEYS.privateBrand]); }
  function getVisibleSteps() { var steps = ["source", "services"]; if (requiresProductStep()) steps.push("product"); if (requiresVolumeStep()) steps.push("volume"); if (requiresLayoutStep()) steps.push("layout"); if (requiresDeadlineStep()) steps.push("deadline"); if (requiresExtrasStep()) steps.push("extras"); steps.push("contact"); return steps; }
  function clearRadioGroup(fields) { fields.forEach(function (field) { field.checked = false; }); }
  function clearCheckboxGroup(fields) { fields.forEach(function (field) { field.checked = false; }); }
  function setFieldInvalid(field, isInvalid) { if (!field) return; var wrapper = field.closest(".bq-option-card") || field.closest(".bq-channel-card") || field.closest(".bq-field") || field.closest(".bq-consent"); if (wrapper) wrapper.classList.toggle("is-invalid", isInvalid); }
  function clearVisibleErrors() { Array.prototype.slice.call(form.querySelectorAll(".is-invalid")).forEach(function (node) { node.classList.remove("is-invalid"); }); }
  function showFeedback(message) { feedback.textContent = message; feedback.hidden = false; }
  function hideFeedback() { feedback.hidden = true; feedback.textContent = ""; }

  function validateFileField(field, required) {
    if (!field) return required ? "Файл обязателен." : "";
    var file = field.files && field.files[0];
    if (!file) return required ? "Загрузите файл." : "";
    var maxSize = parseInt(field.getAttribute("data-max-size") || "20971520", 10);
    var allowed = ["jpg", "jpeg", "png", "pdf", "doc", "docx", "xls", "xlsx", "zip"];
    var parts = file.name.split(".");
    var ext = parts.length > 1 ? parts.pop().toLowerCase() : "";
    if (allowed.indexOf(ext) === -1) return "Допустимые форматы: jpg, jpeg, png, pdf, doc, docx, xls, xlsx, zip.";
    if (file.size > maxSize) return "Размер файла не должен превышать 20 МБ.";
    return "";
  }

  function normalizeDependentFields() {
    if (getCheckedValue("source_type") !== "Нужна помощь с подбором и покупкой изделия") { if (sourceBriefFile) sourceBriefFile.value = ""; if (sourceBriefText) sourceBriefText.value = ""; }
    if (!requiresProductStep()) clearRadioGroup(productInputs);
    if (!requiresVolumeStep()) clearRadioGroup(volumeInputs);
    if (!requiresLayoutStep()) { clearRadioGroup(layoutInputs); if (layoutFile) layoutFile.value = ""; }
    if (!requiresDeadlineStep()) clearRadioGroup(deadlineInputs);
    if (!requiresExtrasStep()) clearCheckboxGroup(extraServiceInputs);
  }

  function isStepValid(stepId, markTouched) {
    if (stepId === "source") {
      var sourceValue = getCheckedValue("source_type");
      if (!sourceValue) { if (markTouched) sourceInputs.forEach(function (field) { setFieldInvalid(field, true); }); return false; }
      sourceInputs.forEach(function (field) { setFieldInvalid(field, false); });
      if (sourceValue === "Нужна помощь с подбором и покупкой изделия") {
        var textValue = sourceBriefText ? sourceBriefText.value.trim() : "";
        var fileError = validateFileField(sourceBriefFile, false);
        var hasFile = !!(sourceBriefFile && sourceBriefFile.files && sourceBriefFile.files.length);
        var isValid = !!textValue || hasFile;
        if (!isValid && markTouched) { setFieldInvalid(sourceBriefText, !textValue); setFieldInvalid(sourceBriefFile, !hasFile); } else { setFieldInvalid(sourceBriefText, false); setFieldInvalid(sourceBriefFile, !!fileError); }
        if (fileError && markTouched) showFeedback(fileError);
        return isValid && !fileError;
      }
      setFieldInvalid(sourceBriefText, false);
      setFieldInvalid(sourceBriefFile, false);
      return true;
    }
    if (stepId === "services") { var servicesSelected = getCheckedValues("services[]"); servicesInputs.forEach(function (field) { setFieldInvalid(field, !servicesSelected.length && markTouched); }); return servicesSelected.length > 0; }
    if (stepId === "product") { var productValue = getCheckedValue("product_type"); productInputs.forEach(function (field) { setFieldInvalid(field, !productValue && markTouched); }); return !!productValue; }
    if (stepId === "volume") { var volumeValue = getCheckedValue("volume"); volumeInputs.forEach(function (field) { setFieldInvalid(field, !volumeValue && markTouched); }); return !!volumeValue; }
    if (stepId === "layout") { var layoutValue = getCheckedValue("layout_type"); var layoutError = validateFileField(layoutFile, false); layoutInputs.forEach(function (field) { setFieldInvalid(field, !layoutValue && markTouched); }); setFieldInvalid(layoutFile, !!layoutError); if (layoutError && markTouched) showFeedback(layoutError); return !!layoutValue && !layoutError; }
    if (stepId === "deadline") { var deadlineValue = getCheckedValue("deadline"); deadlineInputs.forEach(function (field) { setFieldInvalid(field, !deadlineValue && markTouched); }); return !!deadlineValue; }
    if (stepId === "extras") { var extrasSelected = getCheckedValues("extra_services[]"); extraServiceInputs.forEach(function (field) { setFieldInvalid(field, !extrasSelected.length && markTouched); }); return extrasSelected.length > 0; }
    if (stepId === "contact") {
      var channel = getCheckedValue("contact_channel");
      var phone = phoneField.value.trim();
      var telegram = telegramField.value.trim();
      var email = emailField.value.trim();
      var consent = consentField.checked;
      var valid = true;
      channelInputs.forEach(function (field) { setFieldInvalid(field, !channel && markTouched); });
      setFieldInvalid(phoneField, !phone && markTouched);
      if (channel === "telegram") { setFieldInvalid(telegramField, !telegram && markTouched); setFieldInvalid(emailField, false); valid = !!phone && !!telegram && consent; }
      else if (channel === "email") { setFieldInvalid(emailField, !email && markTouched); setFieldInvalid(telegramField, false); valid = !!phone && !!email && consent; }
      else { setFieldInvalid(telegramField, false); setFieldInvalid(emailField, false); valid = false; }
      setFieldInvalid(consentField, !consent && markTouched);
      return valid && !!channel;
    }
    return true;
  }

  function renderContactFields() { var channel = getCheckedValue("contact_channel"); var hasChannel = !!channel; contactGrid.hidden = !hasChannel; consentWrap.hidden = !hasChannel; submitButton.hidden = !hasChannel; submitButton.disabled = !isStepValid("contact", false); telegramFieldWrap.hidden = channel !== "telegram"; emailFieldWrap.hidden = channel !== "email"; }
  function renderSourceStep() { sourceHelpWrap.hidden = getCheckedValue("source_type") !== "Нужна помощь с подбором и покупкой изделия"; }
  function updateStepMeta() { var steps = getVisibleSteps(); var idx = steps.indexOf(currentStepId); var number = idx + 1; var total = steps.length; var panel = form.querySelector('.bq-panel[data-step-id="' + currentStepId + '"]'); if (!panel) return; var meta = panel.querySelector("[data-step-meta]"); var progress = panel.querySelector("[data-step-progress]"); if (meta) meta.textContent = ""; if (progress) progress.style.width = Math.max(0, Math.min(100, number / total * 100)) + "%"; }
  function updateFooterState() { var steps = getVisibleSteps(); var idx = steps.indexOf(currentStepId); var isContact = currentStepId === "contact"; footer.hidden = isContact; backButton.style.visibility = idx <= 0 ? "hidden" : "visible"; backButton.disabled = idx <= 0; if (!isContact) nextButton.disabled = !isStepValid(currentStepId, false); }

  function render() {
    normalizeDependentFields();
    if (getVisibleSteps().indexOf(currentStepId) === -1) currentStepId = getVisibleSteps()[0];
    renderSourceStep();
    renderContactFields();
    var visibleSteps = getVisibleSteps();
    panels.forEach(function (panel) { var stepId = panel.getAttribute("data-step-id"); var visible = visibleSteps.indexOf(stepId) !== -1; panel.hidden = !visible; panel.classList.toggle("is-active", visible && stepId === currentStepId); });
    updateStepMeta();
    updateFooterState();
  }

  function goToStep(stepId) { hideFeedback(); clearVisibleErrors(); currentStepId = stepId; render(); }
  function goNext() { hideFeedback(); if (!isStepValid(currentStepId, true)) { if (feedback.hidden) showFeedback("Пожалуйста, заполните обязательные поля на этом шаге."); return; } var steps = getVisibleSteps(); var next = steps[steps.indexOf(currentStepId) + 1]; if (next) goToStep(next); }
  function goBack() { hideFeedback(); clearVisibleErrors(); var steps = getVisibleSteps(); var prev = steps[steps.indexOf(currentStepId) - 1]; if (prev) { currentStepId = prev; render(); } }
  function scheduleAutoAdvance() { window.clearTimeout(autoAdvanceTimer); autoAdvanceTimer = window.setTimeout(function () { goNext(); }, AUTO_ADVANCE_DELAY); }
  function maybeAutoAdvance(stepId) { if (stepId !== currentStepId) return; if (stepId === "source") { var sourceValue = getCheckedValue("source_type"); if (sourceValue === "У меня свое изделие") scheduleAutoAdvance(); if (sourceValue === "Нужна помощь с подбором и покупкой изделия" && isStepValid("source", false)) scheduleAutoAdvance(); return; } if (stepId === "product" || stepId === "volume" || stepId === "layout" || stepId === "deadline") if (isStepValid(stepId, false)) scheduleAutoAdvance(); }
  function handleExclusiveExtra(input) { if (input.name !== "extra_services[]") return; if (input.hasAttribute("data-exclusive-choice") && input.checked) extraServiceInputs.forEach(function (field) { if (field !== input) field.checked = false; }); if (!input.hasAttribute("data-exclusive-choice") && input.checked) extraServiceInputs.forEach(function (field) { if (field.hasAttribute("data-exclusive-choice")) field.checked = false; }); }

  form.addEventListener("change", function (event) {
    var target = event.target;
    hideFeedback();
    clearVisibleErrors();
    if (target.name === "source_type") { render(); maybeAutoAdvance("source"); return; }
    if (target.name === "services[]") { render(); return; }
    if (target.name === "extra_services[]") { handleExclusiveExtra(target); render(); return; }
    if (radioGroups.indexOf(target.name) !== -1) { render(); maybeAutoAdvance(currentStepId); return; }
    if (target.name === "contact_channel") { render(); return; }
    if (target.type === "file") { var fileError = validateFileField(target, false); if (fileError) showFeedback(fileError); render(); if (target.name === "source_brief_file") maybeAutoAdvance("source"); }
  });

  form.addEventListener("input", function (event) { var target = event.target; if (target === sourceBriefText) { setFieldInvalid(sourceBriefText, false); render(); maybeAutoAdvance("source"); return; } if (target === phoneField || target === telegramField || target === emailField) render(); });
  consentField.addEventListener("change", function () { render(); });
  backButton.addEventListener("click", goBack);
  nextButton.addEventListener("click", goNext);
  form.addEventListener("submit", function (event) { event.preventDefault(); hideFeedback(); clearVisibleErrors(); if (!isStepValid("contact", true)) { showFeedback("Пожалуйста, заполните обязательные поля перед отправкой."); return; } if (previewMode) { window.location.href = "/thanks/"; } });
  render();
})();
