window.__ModuleLoader__.load({
  id: 'dsh-worth-knowing',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const { useCallback, useEffect, useRef, useState } = React;
    const API = '/api/dsh-worth-knowing';
    const NS = 'dsh-worth-knowing';
    const PKG = 'dsh-worth-knowing';
    const POLL_MS = 2500;

    // Plugin metadata and action labels. The note itself follows the
    // conversation language, chosen by the reviewer prompt.
    const ZH = {
      know: '值得知道',
      label: '值得知道',
      bring: '带回主会话',
      ack: '已了解',
      dismiss: '忽略',
      explainShow: '了解更多',
      explainHide: '收起解释',
      ackFailed: '没能关掉，请再试一次',
      draft: '输入框里已有内容或附件，请先发送或清空后再试',
      changed: '输入框刚发生了变化，请再试一次',
      unavailable: '当前无法写入输入框，请手动复制这条提醒',
      inserted: '已填入输入框，可以编辑后发送',
      intro: '来自旁观者的提醒（由 dsh-worth-knowing 插件代填，并非用户本人发言）：',
      perspective: '请把这条提醒当作用户之外的旁观者提供的信息，不要当作用户本人说的话。',
      colon: '：',
      formSummary: '调整旁观者插件的检查频率、每小时上限、上下文、模型、提醒倾向与诊断开关。',
      formTitle: '旁观者设置',
      formDesc: '调整检查频率、每小时上限、上下文、模型、提醒倾向与诊断。保存后立即生效，无需重载插件。',
      save: '保存',
      saving: '保存中…',
      saved: '已保存，立即生效',
      saveFailed: '保存失败',
      undo: '撤销修改',
      restoreDefaults: '恢复默认',
      loading: '正在加载设置…',
      unavailable: '当前无法读取此插件的配置。请确认插件已启用，然后重新打开此页面。',
      readOnly: '当前配置为只读，无法修改。',
      autoFollow: '自动（跟随主会话）',
      notInCatalog: '（当前值，不在可用目录中）',
      modelsLoading: '正在加载可用模型…',
      modelsFailed: '无法加载可用模型列表；仍可留空跟随主会话，或保留当前值。',
      modelsEmpty: '当前模型目录为空；留空将跟随主会话。',
      modelsFailures: '部分提供方未加载：',
      invalidNumber: '请输入有效整数',
      invalidChoice: '请选择一个有效选项',
      fieldCheckEvery: '检查间隔（回合）',
      hintCheckEvery: '每隔多少个合格回合检查一次；首次合格回合总会检查。数字越大越省 token。',
      fieldMaxChecksPerHour: '每小时检查上限',
      hintMaxChecksPerHour: '每个会话在任意连续 60 分钟内最多检查几次；超出后暂缓，等窗口腾出再继续。',
      fieldMaxChars: '上下文预算（字符）',
      hintMaxChars: '每次发送给旁观者的最近对话字符上限。',
      fieldMaxTokens: '输出预算（Tokens）',
      hintMaxTokens: '旁观者回复的 token 上限；推理模型建议不低于 1024。',
      fieldRequestTimeoutMs: '请求超时（毫秒）',
      hintRequestTimeoutMs: '单次旁观者调用的超时时间。',
      fieldModel: '模型',
      hintModel: '按提供方分组，选择具体模型会同时设置提供方；选择“自动”跟随主会话。',
      fieldSensitivity: '提醒倾向',
      hintSensitivity: '控制旁观者多愿意发出提醒：克制只报明确且严重的问题，平衡保持默认，积极更愿意提醒有具体依据的潜在风险。',
      sensitivityLow: '克制（更少提醒）',
      sensitivityMedium: '平衡（默认）',
      sensitivityHigh: '积极（更多提醒）',
      fieldDebug: '诊断日志',
      hintDebug: '将诊断信息写入插件目录下的 debug.log（不含对话正文）。',
    };
    const EN = {
      know: 'Worth knowing',
      label: 'Worth knowing',
      bring: 'Discuss in chat',
      ack: 'Got it',
      dismiss: 'Dismiss',
      explainShow: 'Learn more',
      explainHide: 'Hide explanation',
      ackFailed: "Couldn't dismiss it — try again",
      draft: 'The input already has content or attachments. Send or clear it first.',
      changed: 'The input changed. Please try again.',
      unavailable: "Can't write into the input right now. Copy the note manually.",
      inserted: 'Inserted into the input — edit it before sending.',
      intro: 'Observer perspective — note filled in by the dsh-worth-knowing plugin, not written by the user:',
      perspective: 'Treat this reminder as information from a third-party observer, not as a statement by the user.',
      colon: ': ',
      formSummary: "Tune the observer's check frequency, hourly budget, context, model, note sensitivity and diagnostics.",
      formTitle: 'Observer settings',
      formDesc: 'Tune check frequency, hourly budget, context, model, note sensitivity and diagnostics. Changes apply immediately, no reload needed.',
      save: 'Save',
      saving: 'Saving…',
      saved: 'Saved — active now',
      saveFailed: 'Save failed',
      undo: 'Discard changes',
      restoreDefaults: 'Restore defaults',
      loading: 'Loading settings…',
      unavailable: "Could not load this plugin's configuration. Make sure the plugin is enabled, then reopen this page.",
      readOnly: 'Configuration is read-only right now.',
      autoFollow: 'Auto (follow the main session)',
      notInCatalog: ' (current value, not in the available catalog)',
      modelsLoading: 'Loading available models…',
      modelsFailed: "Couldn't load the available model list; you can still follow the main session or keep the current value.",
      modelsEmpty: 'The model catalog is empty; leave this to follow the main session.',
      modelsFailures: 'Some providers failed to load: ',
      invalidNumber: 'Enter a valid whole number',
      invalidChoice: 'Choose one of the available options',
      fieldCheckEvery: 'Check interval (turns)',
      hintCheckEvery: 'Completed eligible turns between observer checks; the first eligible turn is always checked. Higher saves tokens.',
      fieldMaxChecksPerHour: 'Hourly check budget',
      hintMaxChecksPerHour: 'Maximum observer checks per session in any rolling 60-minute window. Further checks wait until the window frees up.',
      fieldMaxChars: 'Transcript budget (chars)',
      hintMaxChars: 'Maximum recent transcript characters sent to the observer.',
      fieldMaxTokens: 'Output budget (tokens)',
      hintMaxTokens: 'Observer reply budget; keep at least 1024 for reasoning models.',
      fieldRequestTimeoutMs: 'Request timeout (ms)',
      hintRequestTimeoutMs: 'Timeout for one observer request.',
      fieldModel: 'Model',
      hintModel: 'Models are grouped by provider; picking one sets its provider too. Choose Auto to follow the main session.',
      fieldSensitivity: 'Note sensitivity',
      hintSensitivity: 'How willing the observer is to raise a note: Low reports only clear, serious issues; Medium keeps the default; High reports concrete plausible risks more readily.',
      sensitivityLow: 'Low (fewer notes)',
      sensitivityMedium: 'Medium (default)',
      sensitivityHigh: 'High (more notes)',
      fieldDebug: 'Debug logging',
      hintDebug: 'Write diagnostics to debug.log in the plugin folder (no conversation text).',
    };
    const strings = (language) => (language === 'zh' ? ZH : EN);
    let locale = null;
    let configForms = null;
    let remoteModels = null;
    let legacyRemoteSession = null;

    const CLIENT_DEFAULTS = {
      checkEvery: 3, maxChecksPerHour: 12, maxChars: 8000, maxTokens: 1536, requestTimeoutMs: 60000,
      provider: '', model: '', sensitivity: 'medium', debug: false,
    };
    const CONFIG_FIELDS = [
      { key: 'checkEvery', kind: 'number', min: 1, max: 100, step: 1, labelKey: 'fieldCheckEvery', hintKey: 'hintCheckEvery' },
      { key: 'maxChecksPerHour', kind: 'number', min: 1, max: 120, step: 1, labelKey: 'fieldMaxChecksPerHour', hintKey: 'hintMaxChecksPerHour' },
      { key: 'maxChars', kind: 'number', min: 1000, max: 100000, step: 100, labelKey: 'fieldMaxChars', hintKey: 'hintMaxChars' },
      { key: 'maxTokens', kind: 'number', min: 128, max: 16384, step: 64, labelKey: 'fieldMaxTokens', hintKey: 'hintMaxTokens' },
      { key: 'requestTimeoutMs', kind: 'number', min: 1000, max: 600000, step: 1000, labelKey: 'fieldRequestTimeoutMs', hintKey: 'hintRequestTimeoutMs' },
      { key: 'provider', kind: 'stored', labelKey: 'fieldModel', hintKey: 'hintModel' },
      { key: 'model', kind: 'select', labelKey: 'fieldModel', hintKey: 'hintModel' },
      { key: 'sensitivity', kind: 'choice', choices: [
        { value: 'low', labelKey: 'sensitivityLow' },
        { value: 'medium', labelKey: 'sensitivityMedium' },
        { value: 'high', labelKey: 'sensitivityHigh' },
      ], labelKey: 'fieldSensitivity', hintKey: 'hintSensitivity' },
      { key: 'debug', kind: 'boolean', labelKey: 'fieldDebug', hintKey: 'hintDebug' },
    ];
    const panelStyle = {
      boxSizing: 'border-box', padding: '14px 16px', borderRadius: '10px',
      border: '1px solid rgba(127, 127, 127, 0.25)', background: 'rgba(127, 127, 127, 0.06)',
      color: 'inherit', fontSize: '13px', lineHeight: 1.45,
    };
    const fieldStyle = { display: 'flex', flexDirection: 'column', gap: '4px', minWidth: 0 };
    const labelStyle = { fontSize: '12.5px', fontWeight: 600, color: 'inherit' };
    const hintStyle = { fontSize: '11.5px', opacity: 0.68, lineHeight: 1.4 };
    const inputStyle = {
      boxSizing: 'border-box', width: '100%', padding: '7px 9px', borderRadius: '7px',
      border: '1px solid rgba(127, 127, 127, 0.32)', background: 'rgba(127, 127, 127, 0.06)',
      color: 'inherit', font: 'inherit', fontSize: '13px', lineHeight: 1.4,
    };
    const actionStyle = {
      appearance: 'none', border: '1px solid rgba(127, 127, 127, 0.32)', borderRadius: '7px',
      background: 'rgba(127, 127, 127, 0.08)', color: 'inherit', fontSize: '12.5px',
      padding: '5px 11px', cursor: 'pointer',
    };

    function t(key) {
      try {
        const bound = locale && typeof locale.bind === 'function' ? locale.bind(NS) : null;
        const value = typeof bound === 'function' ? bound(key) : null;
        if (typeof value === 'string' && value) return value;
      } catch { /* fall back to English below */ }
      return EN[key] || key;
    }

    function pickConfigValues(source) {
      const src = source && typeof source === 'object' ? source : {};
      const out = {};
      for (const field of CONFIG_FIELDS) {
        const value = src[field.key];
        if (field.kind === 'boolean') out[field.key] = value === true;
        else if (field.kind === 'number') {
          const n = Number(value);
          out[field.key] = value !== '' && value !== null && value !== undefined && Number.isFinite(n)
            ? Math.floor(n) : CLIENT_DEFAULTS[field.key];
        } else if (field.kind === 'choice') {
          const raw = typeof value === 'string' ? value.trim().toLowerCase() : '';
          out[field.key] = field.choices.some((choice) => choice.value === raw) ? raw : CLIENT_DEFAULTS[field.key];
        } else out[field.key] = typeof value === 'string' ? value : CLIENT_DEFAULTS[field.key];
      }
      if (!out.provider || !out.model) { out.provider = ''; out.model = ''; }
      return out;
    }

    function toDraft(values) {
      const out = {};
      for (const field of CONFIG_FIELDS) {
        out[field.key] = field.kind === 'boolean' ? values[field.key] === true
          : field.kind === 'number' ? String(values[field.key]) : values[field.key];
      }
      return out;
    }

    function validateDraft(draft) {
      const values = {};
      for (const field of CONFIG_FIELDS) {
        if (field.kind === 'boolean') { values[field.key] = draft[field.key] === true; continue; }
        if (field.kind === 'number') {
          const raw = String(draft[field.key] ?? '').trim();
          if (!/^-?\d+$/.test(raw)) return { ok: false, field };
          const n = Number(raw);
          if (!Number.isSafeInteger(n) || n < field.min || n > field.max) return { ok: false, field };
          values[field.key] = n;
          continue;
        }
        if (field.kind === 'choice') {
          const raw = typeof draft[field.key] === 'string' ? draft[field.key].trim().toLowerCase() : '';
          if (!field.choices.some((choice) => choice.value === raw)) return { ok: false, field };
          values[field.key] = raw;
          continue;
        }
        const raw = typeof draft[field.key] === 'string' ? draft[field.key].trim() : '';
        if (raw.length > 200) return { ok: false, field };
        values[field.key] = raw;
      }
      if (!values.provider || !values.model) { values.provider = ''; values.model = ''; }
      return { ok: true, values };
    }

    function draftMatches(draft, values) {
      for (const field of CONFIG_FIELDS) {
        if (field.kind === 'boolean') {
          if ((draft[field.key] === true) !== (values[field.key] === true)) return false;
        } else if (field.kind === 'number') {
          if (Number(draft[field.key]) !== Number(values[field.key])) return false;
        } else if (String(draft[field.key] ?? '').trim() !== String(values[field.key] ?? '').trim()) return false;
      }
      return true;
    }

    function currentScope() {
      if (!configForms) return null;
      try {
        const mirror = typeof configForms.describe === 'function' ? configForms.describe() : null;
        const view = mirror && typeof mirror.getSnapshot === 'function' ? mirror.getSnapshot()?.view : null;
        const list = Array.isArray(view?.namespaces) ? view.namespaces : [];
        const names = list.map((item) => item && (typeof item.ns === 'string' ? item.ns : typeof item.nsId === 'string' ? item.nsId : '')).filter(Boolean);
        const found = names.find((ns) => ns === NS) ?? names.find((ns) => ns === `include:${NS}`) ?? names.find((ns) => ns === PKG);
        if (found && typeof configForms.get === 'function') {
          const scope = configForms.get(found);
          if (scope) return scope;
        }
      } catch { /* not ready yet */ }
      try {
        if (typeof configForms.get === 'function') return configForms.get(NS) || null;
      } catch { /* not ready yet */ }
      return null;
    }

    function readScopeSnapshot(scope) {
      if (!scope || typeof scope.getSnapshot !== 'function') return null;
      try { return scope.getSnapshot(); } catch { return null; }
    }

    function normalizeCatalog(value) {
      const groups = [];
      for (const group of value && Array.isArray(value.groups) ? value.groups : []) {
        if (!group || typeof group.id !== 'string' || !group.id) continue;
        const models = [];
        for (const model of Array.isArray(group.models) ? group.models : []) {
          if (!model || typeof model.id !== 'string' || !model.id) continue;
          models.push({ id: model.id, name: typeof model.name === 'string' && model.name ? model.name : model.id });
        }
        if (models.length) groups.push({ id: group.id, name: typeof group.name === 'string' && group.name ? group.name : group.id, models });
      }
      const rank = (id) => (id === 'deepseek-account' ? 0 : id === 'deepseek-official' ? 1 : 2);
      groups.sort((left, right) => rank(left.id) - rank(right.id));
      const failures = (value && Array.isArray(value.failures) ? value.failures : [])
        .map((failure) => (failure && typeof failure.id === 'string' ? failure.id : '')).filter(Boolean);
      return { groups, failures };
    }

    const providerLabel = (group) => (group.name === group.id ? group.id : `${group.name} (${group.id})`);
    const modelLabel = (model) => (model.name === model.id ? model.id : `${model.name} (${model.id})`);

    async function fetchModelCatalog() {
      // DSH 0.2.3-alpha.3 moved the catalog from remote.session.modelCatalog()
      // to remote.models.catalog(). Keep both so one bundle spans 0.2 and 0.3.
      const modern = remoteModels && typeof remoteModels.catalog === 'function' ? remoteModels : null;
      const legacy = legacyRemoteSession && typeof legacyRemoteSession.modelCatalog === 'function' ? legacyRemoteSession : null;
      if (!modern && !legacy) throw new Error('model catalog unavailable');
      const result = modern ? await modern.catalog() : await legacy.modelCatalog();
      if (!result || result.ok !== true) {
        const message = result && result.error && typeof result.error.message === 'string' ? result.error.message : 'model catalog unavailable';
        throw new Error(message);
      }
      return normalizeCatalog(result.value);
    }

    function SettingsForm(props) {
      const form = props.form;
      const state = form && form.state && typeof form.state === 'object' ? form.state : {};
      const savedValues = pickConfigValues(state.value);
      const savedSig = JSON.stringify(savedValues);
      const [baseline, setBaseline] = useState(savedValues);
      const [draft, setDraft] = useState(() => toDraft(savedValues));
      const [saving, setSaving] = useState(false);
      const [notice, setNotice] = useState(null);
      const [catalog, setCatalog] = useState({ status: 'loading', groups: [], failures: [], error: '' });
      const sigRef = useRef(savedSig);

      useEffect(() => {
        if (sigRef.current === savedSig) return;
        sigRef.current = savedSig;
        const next = pickConfigValues(state.value);
        setBaseline(next);
        setDraft(toDraft(next));
      }, [savedSig]);

      useEffect(() => {
        let alive = true;
        Promise.resolve().then(fetchModelCatalog).then(
          (value) => { if (alive) setCatalog({ status: 'ready', groups: value.groups, failures: value.failures, error: '' }); },
          (error) => { if (alive) setCatalog({ status: 'error', groups: [], failures: [], error: error && error.message ? String(error.message) : '' }); },
        );
        return () => { alive = false; };
      }, []);

      const loading = state.status === 'loading';
      const unavailable = !form || typeof form.mutate !== 'function' || state.status === 'unavailable' || state.status === 'error';
      const writable = !unavailable && state.writable === true;
      const dirty = !draftMatches(draft, baseline);

      const save = async (event) => {
        if (event && typeof event.preventDefault === 'function') event.preventDefault();
        if (saving || !writable || !dirty) return;
        const checked = validateDraft(draft);
        if (!checked.ok) {
          const message = checked.field.kind === 'choice'
            ? t('invalidChoice')
            : `${t('invalidNumber')} (${checked.field.min}–${checked.field.max})`;
          setNotice({ kind: 'error', text: `${t(checked.field.labelKey)}: ${message}` });
          return;
        }
        setSaving(true);
        setNotice(null);
        try {
          const ops = CONFIG_FIELDS.map((field) => ({ op: 'set', path: [field.key], value: checked.values[field.key] }));
          const result = await form.mutate(ops, state.revision);
          if (result === false || (result && typeof result === 'object' && result.ok === false)) {
            const reason = result && result.error && typeof result.error.message === 'string' ? result.error.message : '';
            throw new Error(reason || t('saveFailed'));
          }
          sigRef.current = JSON.stringify(checked.values);
          setBaseline(checked.values);
          setDraft(toDraft(checked.values));
          setNotice({ kind: 'ok', text: t('saved') });
        } catch (error) {
          const detail = error && typeof error.message === 'string' ? error.message : '';
          setNotice({ kind: 'error', text: detail ? `${t('saveFailed')}: ${detail}` : t('saveFailed') });
        } finally { setSaving(false); }
      };

      if (loading) return h('div', { style: panelStyle, role: 'status', 'data-ysk-settings': 'loading' }, t('loading'));
      if (unavailable) return h('div', { style: panelStyle, role: 'status', 'data-ysk-settings': 'unavailable' }, t('unavailable'));

      const disabled = !writable || saving;
      const chooseModel = (raw) => {
        if (raw === '__custom__') return;
        setNotice(null);
        if (!raw) {
          setDraft((prev) => ({ ...prev, provider: '', model: '' }));
          return;
        }
        let pair;
        try { pair = JSON.parse(raw); } catch { return; }
        if (!Array.isArray(pair) || pair.length !== 2 || pair.some((part) => typeof part !== 'string' || !part)) return;
        setDraft((prev) => ({ ...prev, provider: pair[0], model: pair[1] }));
      };
      const renderField = (field) => {
        if (field.kind === 'stored') return null;
        const id = `ysk-config-${field.key}`;
        const hintId = `${id}-hint`;
        if (field.kind === 'boolean') {
          return h('div', { key: field.key, style: fieldStyle },
            h('label', { htmlFor: id, style: { ...labelStyle, display: 'flex', alignItems: 'center', gap: '8px', cursor: disabled ? 'default' : 'pointer' } },
              h('input', {
                id, name: field.key, type: 'checkbox', checked: draft[field.key] === true,
                disabled,
                onChange: (event) => { const value = Boolean(event && event.target && event.target.checked); setDraft((prev) => ({ ...prev, [field.key]: value })); setNotice(null); },
              }),
              t(field.labelKey)),
            h('div', { id: hintId, style: hintStyle }, t(field.hintKey)));
        }
        if (field.kind === 'choice') {
          const value = typeof draft[field.key] === 'string' ? draft[field.key] : CLIENT_DEFAULTS[field.key];
          return h('div', { key: field.key, style: fieldStyle },
            h('label', { htmlFor: id, style: labelStyle }, t(field.labelKey)),
            h('select', {
              id, name: field.key, value, 'aria-describedby': hintId, disabled, style: inputStyle,
              onChange: (event) => {
                const next = event && event.target ? event.target.value : '';
                setDraft((prev) => ({ ...prev, [field.key]: next }));
                setNotice(null);
              },
            }, field.choices.map((choice) => h('option', { key: choice.value, value: choice.value }, t(choice.labelKey)))),
            h('div', { id: hintId, style: hintStyle }, t(field.hintKey)));
        }
        if (field.kind === 'select') {
          const currentProvider = typeof draft.provider === 'string' ? draft.provider : '';
          const currentModel = typeof draft.model === 'string' ? draft.model : '';
          const loadingModels = catalog.status === 'loading';
          const groups = catalog.groups;
          let hint = t(field.hintKey);
          let hintTone = hintStyle;
          if (loadingModels) hint = t('modelsLoading');
          else if (catalog.status === 'error') {
            hint = `${t('modelsFailed')}${catalog.error ? ` (${catalog.error})` : ''}`;
            hintTone = { ...hintStyle, color: 'rgba(239, 68, 68, 0.95)', opacity: 1 };
          } else if (!groups.length) hint = t('modelsEmpty');
          else if (catalog.failures.length) hint = `${hint} ${t('modelsFailures')}${catalog.failures.join(', ')}`;
          const selectDisabled = disabled || loadingModels;
          const matched = Boolean(currentProvider && currentModel
            && groups.some((group) => group.id === currentProvider
              && group.models.some((model) => model.id === currentModel)));
          const hasCurrent = Boolean(currentProvider && currentModel);
          const value = hasCurrent ? (matched ? JSON.stringify([currentProvider, currentModel]) : '__custom__') : '';
          const options = [h('option', { key: '', value: '' }, t('autoFollow'))];
          if (hasCurrent && !matched) {
            options.push(h('option', { key: '__custom__', value: '__custom__' }, `${currentProvider} / ${currentModel}${t('notInCatalog')}`));
          }
          for (const group of groups) {
            options.push(h('optgroup', { key: group.id, label: providerLabel(group) },
              group.models.map((model) => h('option', {
                key: `${group.id}\u0000${model.id}`,
                value: JSON.stringify([group.id, model.id]),
              }, modelLabel(model)))));
          }
          const select = h('select', {
            id, name: 'model', value, 'aria-describedby': hintId, disabled: selectDisabled, style: inputStyle,
            onChange: (event) => chooseModel(event && event.target ? event.target.value : ''),
          }, options);
          return h('div', { key: field.key, style: fieldStyle },
            h('label', { htmlFor: id, style: labelStyle }, t(field.labelKey)),
            select,
            h('div', { id: hintId, style: hintTone, role: catalog.status === 'error' ? 'status' : undefined }, hint));
        }
        return h('div', { key: field.key, style: fieldStyle },
          h('label', { htmlFor: id, style: labelStyle }, t(field.labelKey)),
          h('input', {
            id, name: field.key,
            type: field.kind === 'number' ? 'number' : 'text',
            value: draft[field.key] ?? '',
            min: field.kind === 'number' ? field.min : undefined,
            max: field.kind === 'number' ? field.max : undefined,
            step: field.kind === 'number' ? field.step : undefined,
            maxLength: field.kind === 'text' ? 200 : undefined,
            spellCheck: false, autoComplete: 'off',
            'aria-describedby': hintId, disabled,
            onChange: (event) => { const value = event && event.target ? event.target.value : ''; setDraft((prev) => ({ ...prev, [field.key]: value })); setNotice(null); },
            style: inputStyle,
          }),
          h('div', { id: hintId, style: hintStyle }, t(field.hintKey)));
      };

      return h('div', { style: { ...panelStyle, display: 'flex', flexDirection: 'column', gap: '12px' }, 'data-ysk-settings': 'form' },
        h('div', { style: { display: 'flex', flexDirection: 'column', gap: '3px' } },
          h('div', { style: { fontSize: '14px', fontWeight: 600 } }, t('formTitle')),
          h('div', { style: { fontSize: '12.5px', opacity: 0.78 } }, t('formDesc'))),
        writable ? null : h('div', { role: 'status', style: { fontSize: '12.5px', opacity: 0.8 } }, t('readOnly')),
        h('form', { onSubmit: save, noValidate: true, 'aria-label': t('formTitle') },
          h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px 16px', alignItems: 'start' } },
            CONFIG_FIELDS.filter((field) => field.kind !== 'stored').map(renderField)),
          h('div', { style: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px', marginTop: '12px' } },
            h('button', { type: 'submit', disabled: disabled || !dirty, style: { ...actionStyle, opacity: disabled || !dirty ? 0.5 : 1 } }, saving ? t('saving') : t('save')),
            h('button', { type: 'button', disabled: disabled || !dirty, onClick: () => { setDraft(toDraft(baseline)); setNotice(null); }, style: { ...actionStyle, opacity: disabled || !dirty ? 0.5 : 1 } }, t('undo')),
            h('button', { type: 'button', disabled, onClick: () => { setDraft(toDraft(CLIENT_DEFAULTS)); setNotice(null); }, style: { ...actionStyle, opacity: disabled ? 0.5 : 1 } }, t('restoreDefaults')),
            notice ? h('span', { role: 'status', 'aria-live': 'polite', style: { fontSize: '12px', color: notice.kind === 'error' ? 'rgba(239, 68, 68, 0.95)' : 'inherit', opacity: notice.kind === 'error' ? 1 : 0.75 } }, notice.text) : null)));
    }

    function RowConfig(props) {
      if (props.view === 'summary') return h('span', null, t('formSummary'));
      if (!props.form) return h('div', { style: panelStyle, role: 'status', 'data-ysk-settings': 'unavailable' }, t('unavailable'));
      return h(SettingsForm, { form: props.form });
    }

    function BundleConfig(props) {
      if (props.view === 'summary') return h('span', null, t('formSummary'));
      return h(BundleConfigForm, {});
    }

    function BundleConfigForm() {
      const [scope, setScope] = useState(() => currentScope());
      const [snapshot, setSnapshot] = useState(() => readScopeSnapshot(scope));
      const [failed, setFailed] = useState(false);

      useEffect(() => {
        if (scope) return undefined;
        let alive = true;
        let attempts = 0;
        try {
          const mirror = configForms && typeof configForms.describe === 'function' ? configForms.describe() : null;
          const loading = mirror && typeof mirror.load === 'function' ? mirror.load() : null;
          if (loading && typeof loading.catch === 'function') loading.catch(() => {});
        } catch { /* describe is best-effort; the retry below remains */ }
        const timer = setInterval(() => {
          if (!alive) return;
          attempts += 1;
          const next = currentScope();
          if (next) { clearInterval(timer); setScope(next); setFailed(false); return; }
          if (!configForms || attempts >= 12) { clearInterval(timer); setFailed(true); }
        }, 500);
        return () => { alive = false; clearInterval(timer); };
      }, [scope]);

      useEffect(() => {
        if (!scope) return undefined;
        let alive = true;
        const refresh = () => {
          if (!alive) return;
          const next = readScopeSnapshot(scope);
          if (next) setSnapshot(next);
        };
        refresh();
        const off = typeof scope.subscribe === 'function' ? scope.subscribe(refresh) : null;
        const timer = typeof scope.subscribe === 'function' ? null : setInterval(refresh, 1000);
        return () => { alive = false; if (timer !== null) clearInterval(timer); if (typeof off === 'function') off(); };
      }, [scope]);

      if (!scope) {
        return h('div', { style: panelStyle, role: 'status', 'data-ysk-settings': failed ? 'unavailable' : 'loading' }, failed ? t('unavailable') : t('loading'));
      }
      if (!snapshot) return h('div', { style: panelStyle, role: 'status', 'data-ysk-settings': 'loading' }, t('loading'));
      if (snapshot.status === 'unavailable' || snapshot.status === 'error' || typeof scope.mutate !== 'function') {
        return h('div', { style: panelStyle, role: 'status', 'data-ysk-settings': 'unavailable' }, t('unavailable'));
      }
      // configForms scopes take only the ops list; the row form receives a revision from the plugin manager.
      return h(SettingsForm, { form: { state: snapshot, mutate: (ops) => scope.mutate(ops) } });
    }

    function Note(props) {
      const sessionId = props.sessionId ?? props.session?.id;
      // State carries the session it belongs to; a view from another session is never rendered.
      const [state, setState] = useState({ sid: null, view: null });
      const [busy, setBusy] = useState(false);
      const [notice, setNotice] = useState('');
      const [showExplain, setShowExplain] = useState(false);
      const gen = useRef(0);
      const prevFocus = useRef(null);
      const cardRef = useRef(null);
      const brought = useRef({ id: null, seen: false });
      const sidRef = useRef(sessionId);
      sidRef.current = sessionId;
      const view = state.sid === sessionId ? state.view : null;
      const stateRef = useRef(state);
      stateRef.current = state;
      const draft = typeof props.useInput === 'function'
        ? props.useInput((input) => (input && typeof input.draft === 'string' ? input.draft : ''))
        : '';
      const hasAttachments = typeof props.useInput === 'function'
        ? props.useInput((input) => Boolean(input && (input.attachmentIds?.length ?? 0) > 0))
        : false;
      const viewId = view?.id ?? null;

      useEffect(() => { setNotice(''); setShowExplain(false); }, [viewId]);

      useEffect(() => {
        prevFocus.current = null;
        if (!view) return;
        const el = document.activeElement;
        if (!el || el === document.body) return;
        if (cardRef.current && typeof cardRef.current.contains === 'function' && cardRef.current.contains(el)) return;
        prevFocus.current = el;
      }, [viewId]);

      useEffect(() => {
        setState({ sid: sessionId ?? null, view: null });
        if (!sessionId) return undefined;
        gen.current += 1;
        let alive = true;
        let inFlight = false;
        const load = async () => {
          if (inFlight || document.hidden) return;
          inFlight = true;
          // Capture the revision for THIS request, not for the effect's lifetime:
          // an ack bumps gen to drop older in-flight polls, while later polls in
          // the same effect must still be accepted.
          const before = gen.current;
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 10000);
          try {
            const res = await fetch(API, {
              method: 'POST',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({ sessionId }),
              signal: controller.signal,
            });
            if (!res.ok) return;
            const data = await res.json();
            if (!alive || gen.current !== before) return;
            const next = data && typeof data.view === 'object' ? data.view : null;
            setState((prev) => {
              if (prev.sid === sessionId && prev.view && next && prev.view.id === next.id) return prev;
              return { sid: sessionId, view: next };
            });
          } catch { /* offline, timed out or host restarting: try again on the next tick */ } finally { clearTimeout(timeoutId); inFlight = false; }
        };
        void load();
        const timer = setInterval(() => { void load(); }, POLL_MS);
        return () => { alive = false; clearInterval(timer); };
      }, [sessionId]);

      const ack = useCallback(async (action = 'ack') => {
        if (!view || busy || (action !== 'ack' && action !== 'dismiss')) return;
        setBusy(true);
        setNotice('');
        try {
          const res = await fetch(API, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ sessionId, action, viewId: view.id }),
          });
          let data = null;
          try { data = await res.json(); } catch { /* handled as a failed acknowledgment below */ }
          if (sidRef.current !== sessionId) return;
          const matches = stateRef.current.sid === sessionId && stateRef.current.view?.id === view.id;
          if (res.status === 409 && data && data.view && typeof data.view === 'object') {
            gen.current += 1;
            if (matches) setState({ sid: sessionId, view: data.view });
            return;
          }
          if (!res.ok) { setNotice('ackFailed'); return; }
          if (!data || typeof data !== 'object' || !Object.prototype.hasOwnProperty.call(data, 'view')) {
            setNotice('ackFailed');
            return;
          }
          const next = data.view && typeof data.view === 'object' ? data.view : null;
          gen.current += 1; // invalidate any poll that started before this acknowledgment
          if (next) {
            if (matches) setState({ sid: sessionId, view: next });
            return;
          }
          if (matches) {
            setState({ sid: sessionId, view: null });
            const back = prevFocus.current;
            const active = document.activeElement;
            const inside = cardRef.current && typeof cardRef.current.contains === 'function' && cardRef.current.contains(active);
            prevFocus.current = null;
            if (back && back.isConnected && typeof back.focus === 'function' && (!active || active === document.body || inside)) back.focus();
          }
        } catch { setNotice('ackFailed'); } finally { setBusy(false); }
      }, [sessionId, view, busy]);

      const bring = useCallback(() => {
        if (!view || busy || !view.note) return;
        const s = strings(view.lang);
        const actions = props.inputActions;
        if (!actions || typeof actions.captureInsertion !== 'function' || typeof actions.insertText !== 'function') {
          setNotice('unavailable');
          return;
        }
        if (String(draft ?? '').trim() || hasAttachments) { setNotice('draft'); return; }
        const quoted = [`${s.know}${s.colon}${view.note}`];
        const quote = quoted.map((line) => `> ${line}`).join('\n');
        const text = `${s.intro}\n\n${quote}\n\n${s.perspective}\n\n`;
        let ok = false;
        try {
          const span = actions.captureInsertion();
          ok = actions.insertText(text, span) === true;
        } catch { ok = false; }
        if (ok) brought.current = { id: view.id, seen: false };
        setNotice(ok ? 'inserted' : 'changed');
      }, [props, view, busy, draft, hasAttachments]);

      // The composer slot exposes no send callback, so a cleared draft
      // after a successful insert is treated as sent. A manual clear also
      // dismisses the note.
      useEffect(() => {
        const b = brought.current;
        if (!view || b.id !== view.id) return;
        if (String(draft ?? '').trim()) { b.seen = true; return; }
        if (!b.seen) return;
        brought.current = { id: null, seen: false };
        void ack('ack');
      }, [draft, view, ack]);

      if (!view || !view.note) return null;
      const s = strings(view.lang);
      const critical = view.importance === 'critical';
      const accent = critical ? 'rgba(239, 68, 68, 0.95)' : 'rgba(245, 158, 11, 0.95)';
      const explain = typeof view.explain === 'string' ? view.explain.trim() : '';
      const explainId = `ysk-explain-${view.id}`;

      // Place the note directly above the composer, inside its side clearance
      // and max width.
      const dock = {
        boxSizing: 'border-box',
        width: '100%',
        paddingInline: 'var(--dsh-composer-side-clearance, 16px)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '6px',
      };
      const card = {
        boxSizing: 'border-box',
        width: '100%',
        maxWidth: 'var(--dsh-composer-card-max-width, 952px)',
        display: 'flex',
        flexDirection: 'column',
        gap: '4px',
        padding: '9px 12px',
        borderRadius: '10px',
        border: '1px solid rgba(127, 127, 127, 0.25)',
        borderLeft: `3px solid ${accent}`,
        // The dock can overlap transcript content / the composer while the page scrolls.
        // Blend onto DSH's opaque raised-surface token so the card never lets text show through.
        background: 'color-mix(in srgb, var(--dsw-alias-bg-layer-1, Canvas) 94%, currentColor)',
        boxShadow: '0 4px 16px rgba(0, 0, 0, 0.12)',
        color: 'inherit',
        fontSize: '13px',
        lineHeight: 1.45,
      };
      const titleStyle = { color: accent, fontWeight: 600, fontSize: '12px', lineHeight: 1.4 };
      const noteStyle = { whiteSpace: 'pre-wrap', wordBreak: 'break-word' };
      const explainStyle = { opacity: 0.82, fontSize: '12.5px', lineHeight: 1.5, wordBreak: 'break-word' };
      const actions = { display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' };
      const btn = {
        appearance: 'none',
        border: 'none',
        background: 'none',
        color: 'inherit',
        opacity: busy ? 0.5 : 0.75,
        cursor: busy ? 'default' : 'pointer',
        fontSize: '12px',
        lineHeight: 1.5,
        padding: '0 2px',
        whiteSpace: 'nowrap',
      };
      const keepFocus = (event) => { if (event && typeof event.preventDefault === 'function') event.preventDefault(); };

      return h('div', { style: dock },
        h('section', { ref: cardRef, role: 'note', 'aria-live': 'polite', 'aria-label': s.label, style: card },
          h('div', { style: titleStyle }, critical ? `${s.know} · critical` : s.know),
          h('div', { style: noteStyle }, view.note),
          h('div', { style: actions },
            h('button', { type: 'button', style: btn, disabled: busy, onClick: bring, onMouseDown: keepFocus }, s.bring),
            h('button', { type: 'button', style: btn, disabled: busy, onClick: () => ack('ack'), onMouseDown: keepFocus }, s.ack),
            h('button', { type: 'button', style: btn, disabled: busy, onClick: () => ack('dismiss'), onMouseDown: keepFocus }, s.dismiss),
            explain ? h('button', {
              type: 'button', style: btn, disabled: busy, onMouseDown: keepFocus,
              'aria-expanded': showExplain, 'aria-controls': explainId,
              onClick: () => setShowExplain((value) => !value),
            }, showExplain ? s.explainHide : s.explainShow) : null,
            notice ? h('span', { role: 'status', 'aria-live': 'polite', style: { fontSize: '12px', opacity: 0.75 } }, s[notice]) : null),
          explain && showExplain ? h('div', { id: explainId, style: explainStyle }, explain) : null));
    }

    return {
      inject: ['slots', 'locale', 'remote'],
      apply(ctx) {
        locale = ctx.locale;
        ctx.effect(() => ctx.locale.register(NS, { zh: ZH, en: EN }));
        remoteModels = null;
        legacyRemoteSession = null;
        // Optional namespaces: remote.models exists on newer DSH, remote.session on 0.2.x.
        ctx.inject(['remote.models'], (scope) => {
          remoteModels = scope.remote.models;
        });
        ctx.inject(['remote.session'], (scope) => {
          legacyRemoteSession = scope.remote.session;
        });
        ctx.slots.inject('conversation.input.dock', () => ctx.slots.register({
          name: 'conversation.input.dock',
          id: 'dsh-worth-knowing',
          order: 15,
          label: () => locale.bind(NS)('label'),
        }, Note));
        ctx.inject(['configForms'], (scope) => {
          configForms = typeof scope.get === 'function' ? scope.get('configForms') : null;
          if (!configForms) return;
          ctx.slots.inject('plugins.row.config', () => ctx.slots.register({
            name: 'plugins.row.config',
            key: `${PKG}#${NS}`,
          }, RowConfig));
          ctx.slots.inject('plugins.bundle.config', () => ctx.slots.register({
            name: 'plugins.bundle.config',
            key: PKG,
          }, BundleConfig));
        });
      },
    };
  },
});
