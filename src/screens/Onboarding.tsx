import { useEffect, useState } from 'react';
import { AuthSheet } from '../components/AuthForm';
import { HabitIcon, Icon } from '../components/Icon';
import { TIME_LABEL } from '../components/labels';
import { AREA_PHOTOS, WELCOME_PHOTOS } from '../components/photos';
import { Rolling, TimeWheel, formatTime, sleepLength } from '../components/TimeWheel';
import { type Prefs, setPrefs } from '../lib/prefs';
import { FOCUS_AREAS, presetInput, presetsFor, type Preset } from '../lib/presets';
import { describeSchedule } from '../lib/stats';
import { addHabit } from '../lib/store';

const SLIDES = [
  { title: ['Small habits.', 'Big change.'], text: 'Build good habits and drop bad ones, one small step at a time.' },
  { title: ['Show up,', 'even on hard days.'], text: 'Missed a day? No problem. Your progress stays, and each habit keeps growing stronger.' },
  { title: ['One tap.', 'That’s it.'], text: 'Check off in a second. Works offline, and syncs to all your devices when you sign in.' },
];

/** Steps after the welcome screen. */
const STEPS = 4;

/** First run: a welcome, your name, what to work on, when your day runs, and 2–3 habits to begin with. */
export function Onboarding({ prefs, canSignIn }: { prefs: Prefs; canSignIn: boolean }) {
  const [step, setStep] = useState(0);
  const [name, setName] = useState(prefs.name);
  const [focus, setFocus] = useState<string[]>(prefs.focus);
  const [wake, setWake] = useState(prefs.wake);
  const [sleep, setSleep] = useState(prefs.sleep);
  const [setting, setSetting] = useState<'wake' | 'sleep'>('wake');
  const [picked, setPicked] = useState<string[]>([]);
  const [signingIn, setSigningIn] = useState(false);

  const suggestions = presetsFor(focus);
  const chosen = suggestions.filter(p => picked.includes(p.key));

  const toggleFocus = (id: string) =>
    setFocus(current => (current.includes(id) ? current.filter(f => f !== id) : [...current, id]));
  const togglePick = (key: string) =>
    setPicked(current => (current.includes(key) ? current.filter(k => k !== key) : [...current, key]));

  const goToPicks = () => {
    // Suggest one habit from each chosen area (at most three), so there's a sensible start.
    if (!picked.length) {
      const firsts = focus.map(area => suggestions.find(p => p.area === area)?.key).filter(Boolean) as string[];
      setPicked(firsts.slice(0, 3));
    }
    setStep(4);
  };

  const finish = () => {
    for (const preset of chosen) addHabit(presetInput(preset));
    setPrefs({ onboarded: true, name: name.trim(), focus, wake, sleep });
  };

  if (step === 0) {
    return (
      <>
        <Welcome onStart={() => setStep(1)} onSignIn={canSignIn ? () => setSigningIn(true) : undefined} />
        {signingIn && <AuthSheet onClose={() => setSigningIn(false)} startWith="signin" />}
      </>
    );
  }

  const first = name.trim().split(/\s+/)[0];
  // Group the suggestions by area, in the order the areas were picked.
  const areaOrder = focus.length ? focus : FOCUS_AREAS.map(a => a.id);
  const groups = areaOrder
    .map(id => ({ area: FOCUS_AREAS.find(a => a.id === id)!, presets: suggestions.filter(p => p.area === id) }))
    .filter(g => g.area && g.presets.length);

  return (
    <div className="onboarding">
      <div className="ob-top">
        <button type="button" className="icon-btn" onClick={() => setStep(step - 1)} aria-label="Back">
          <Icon name="back" size={20} />
        </button>
        <div className="ob-steps" aria-label={`Step ${step} of ${STEPS}`}>
          {Array.from({ length: STEPS }, (_, i) => <span key={i} className={i < step ? 'is-done' : ''} />)}
        </div>
      </div>

      {step === 1 && (
        <form className="ob-body" style={{ flex: 1 }} onSubmit={e => { e.preventDefault(); setStep(2); }} id="name-form">
          <span className="eyebrow">Nice to meet you</span>
          <h1 className="ob-title">What should we call you?</h1>
          <p className="ob-text">Just a first name is fine. It stays on this device.</p>
          <input
            className="name-input"
            value={name}
            onChange={e => setName(e.target.value)}
            placeholder="Your name"
            maxLength={30}
            autoComplete="given-name"
            autoCapitalize="words"
            enterKeyHint="next"
            aria-label="Your name"
          />
        </form>
      )}

      {step === 2 && (
        <div className="ob-body">
          <span className="eyebrow">{first ? `Hi ${first}` : 'Your goals'}</span>
          <h1 className="ob-title">What do you want to work on?</h1>
          <p className="ob-text">Pick as many as you like. We’ll suggest habits that fit.</p>
          <div className="focus-grid">
            {FOCUS_AREAS.map(area => (
              <button
                key={area.id}
                type="button"
                className="focus-card"
                aria-pressed={focus.includes(area.id)}
                onClick={() => toggleFocus(area.id)}
              >
                <img src={AREA_PHOTOS[area.id]} alt="" loading="lazy" />
                <span className="focus-check" aria-hidden="true"><Icon name="check" size={16} /></span>
                <strong>{area.label}</strong>
              </button>
            ))}
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="ob-body">
          <span className="eyebrow">Your rhythm</span>
          <h1 className="ob-title">When does your day start and end?</h1>
          <p className="ob-text">So the app knows what counts as your morning and evening.</p>
          <div className="time-tabs" role="tablist" aria-label="Which time to set">
            <button type="button" role="tab" className="time-tab" aria-selected={setting === 'wake'} onClick={() => setSetting('wake')}>
              <span className="time-tab-label"><Icon name="sun" size={18} fill={setting === 'wake'} /> I wake up</span>
              <strong><Rolling text={formatTime(wake)} /></strong>
            </button>
            <button type="button" role="tab" className="time-tab" aria-selected={setting === 'sleep'} onClick={() => setSetting('sleep')}>
              <span className="time-tab-label"><Icon name="moon" size={18} fill={setting === 'sleep'} /> I go to bed</span>
              <strong><Rolling text={formatTime(sleep)} /></strong>
            </button>
          </div>
          <TimeWheel
            value={setting === 'wake' ? wake : sleep}
            onChange={setting === 'wake' ? setWake : setSleep}
            label={setting === 'wake' ? 'Wake-up time' : 'Bedtime'}
          />
          <p className="time-note">About <Rolling text={sleepLength(sleep, wake)} /> of sleep</p>
        </div>
      )}

      {step === 4 && (
        <div className="ob-body">
          <span className="eyebrow">Almost there</span>
          <h1 className="ob-title">Pick a few to start</h1>
          <p className="ob-text">Two or three is plenty. Small and steady wins, and you can add more any time.</p>
          <div className="pick-list">
            {groups.map(({ area, presets }) => (
              <div key={area.id} className="pick-list">
                <h2 className="pick-area">{area.label}</h2>
                {presets.map(preset => (
                  <PickRow key={preset.key} preset={preset} picked={picked.includes(preset.key)} onToggle={() => togglePick(preset.key)} />
                ))}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="ob-actions">
        {step === 1 && (
          <button type="submit" form="name-form" className="btn btn-primary btn-lg btn-block">
            {name.trim() ? 'Continue' : 'Skip for now'}
          </button>
        )}
        {step === 2 && (
          <button type="button" className="btn btn-primary btn-lg btn-block" onClick={() => setStep(3)}>
            {focus.length ? `Continue with ${focus.length}` : 'Skip'}
          </button>
        )}
        {step === 3 && (
          <button type="button" className="btn btn-primary btn-lg btn-block" onClick={goToPicks}>Continue</button>
        )}
        {step === 4 && (
          <>
            <button type="button" className="btn btn-primary btn-lg btn-block" onClick={finish}>
              {picked.length ? `Start with ${picked.length} ${picked.length === 1 ? 'habit' : 'habits'}` : 'Start without habits'}
              <Icon name="arrow" size={18} />
            </button>
            {picked.length > 4 && <p className="footnote" style={{ textAlign: 'center' }}>Tip: starting with fewer makes it easier to keep going.</p>}
          </>
        )}
      </div>
    </div>
  );
}

function Welcome({ onStart, onSignIn }: { onStart: () => void; onSignIn?: () => void }) {
  const [slide, setSlide] = useState(0);

  // Move to the next photo every few seconds.
  useEffect(() => {
    const timer = setInterval(() => setSlide(s => (s + 1) % SLIDES.length), 5000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="welcome">
      {WELCOME_PHOTOS.map((src, i) => (
        <img key={src} className={`welcome-photo ${i === slide ? 'is-active' : ''}`} src={src} alt="" />
      ))}
      <div className="brand"><span className="brand-mark"><Icon name="check" size={18} /></span> Habits</div>
      <div className="welcome-inner">
        <h1 className="welcome-title" key={`t${slide}`}>
          {SLIDES[slide].title[0]}<br /><em>{SLIDES[slide].title[1]}</em>
        </h1>
        <p className="welcome-text" key={`p${slide}`}>{SLIDES[slide].text}</p>
        <div className="welcome-dots" role="tablist" aria-label="Slides">
          {SLIDES.map((s, i) => (
            <button
              key={s.title[0]}
              type="button"
              role="tab"
              aria-current={i === slide}
              aria-selected={i === slide}
              aria-label={`Slide ${i + 1}`}
              onClick={() => setSlide(i)}
            />
          ))}
        </div>
        <button type="button" className="btn btn-primary btn-lg btn-block" onClick={onStart}>
          Get started <Icon name="arrow" size={18} />
        </button>
        {onSignIn && (
          <button type="button" className="link-btn" onClick={onSignIn}>
            Already have an account? <strong>Sign in</strong>
          </button>
        )}
      </div>
    </div>
  );
}

const presetDetail = (preset: Preset) => preset.kind === 'quit'
  ? 'Count your days free'
  : `${describeSchedule(preset)} · ${TIME_LABEL[preset.time]}${preset.kind === 'amount' ? ` · ${preset.target.toLocaleString()} ${preset.unit}` : ''}`;

function PickRow({ preset, picked, onToggle }: { preset: Preset; picked: boolean; onToggle: () => void }) {
  const detail = presetDetail(preset);
  return (
    <button type="button" className="pick-row glass" aria-pressed={picked} onClick={onToggle}>
      <HabitIcon icon={preset.emoji} name={preset.name} color={preset.color} />
      <span className="habit-body">
        <span className="habit-name">{preset.name}</span>
        <span className="habit-sub">{detail}</span>
      </span>
      <span className="pick-check" aria-hidden="true"><Icon name="check" size={15} /></span>
    </button>
  );
}
