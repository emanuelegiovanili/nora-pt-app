import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Navigate, useLocation } from 'react-router-dom';
import { Lock, Mail } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { TextField } from '../../components/ui/TextField';
import { AuthSplash, homeFor } from '../../components/layout/RouteGuards';
import { useAuthStore, isRemembered } from '../../store/authStore';
import styles from './LoginPage.module.css';

const schema = z.object({
  email: z.string().min(1, 'Inserisci la tua email.').email('Email non valida.'),
  password: z.string().min(6, 'La password deve avere almeno 6 caratteri.'),
});

type FormValues = z.infer<typeof schema>;

export function LoginPage() {
  const initialized = useAuthStore((s) => s.initialized);
  const session = useAuthStore((s) => s.session);
  const profile = useAuthStore((s) => s.profile);
  const signIn = useAuthStore((s) => s.signIn);
  const error = useAuthStore((s) => s.error);
  const clearError = useAuthStore((s) => s.clearError);
  const location = useLocation();

  const [remember, setRemember] = useState(isRemembered);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { email: '', password: '' },
  });

  if (!initialized) return <AuthSplash />;

  // Already signed in — bounce to the role's home instead of showing the form.
  if (session && profile) {
    const from = (location.state as { from?: string } | null)?.from;
    return <Navigate to={from ?? homeFor(profile.role)} replace />;
  }

  const onSubmit = async (values: FormValues) => {
    clearError();
    try {
      await signIn(values.email, values.password, remember);
    } catch {
      // The store already surfaced a human-readable message.
    }
  };

  return (
    <div className={styles.page}>
      <div className={styles.card}>
        <div className={styles.brand}>
          <span className={styles.brandName}>Nora</span>
          <span className={styles.brandTagline}>Coaching &amp; Nutrition</span>
        </div>

        <form className={styles.form} onSubmit={handleSubmit(onSubmit)} noValidate>
          <TextField
            label="Email"
            type="email"
            size="lg"
            autoComplete="email"
            inputMode="email"
            placeholder="nome@esempio.it"
            icon={<Mail size={16} />}
            error={errors.email?.message}
            {...register('email')}
          />

          <TextField
            label="Password"
            type="password"
            size="lg"
            autoComplete="current-password"
            placeholder="••••••••"
            icon={<Lock size={16} />}
            error={errors.password?.message}
            {...register('password')}
          />

          <div>
            <label className={styles.remember}>
              <input
                type="checkbox"
                className={styles.checkbox}
                checked={remember}
                onChange={(event) => setRemember(event.target.checked)}
              />
              Ricordami su questo dispositivo
            </label>
            <p className={styles.rememberHint}>
              {remember
                ? 'Resterai connesso anche dopo aver chiuso l’app.'
                : 'Verrai disconnesso alla chiusura del browser.'}
            </p>
          </div>

          {error && <p className={styles.error}>{error}</p>}

          <Button type="submit" size="lg" block loading={isSubmitting}>
            Accedi
          </Button>
        </form>
      </div>
    </div>
  );
}
