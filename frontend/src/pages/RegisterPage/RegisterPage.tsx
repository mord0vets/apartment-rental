import {
  useState,
  type FormEvent,
} from 'react';

import { useAuth } from '@/context/AuthContext';

import s from './RegisterPage.module.css';

export interface RegisterPageProps {
  onNavigate: (id: string) => void;
}

export function RegisterPage({
  onNavigate,
}: RegisterPageProps) {
  const { register } = useAuth();

  const [name, setName] =
    useState('');

  const [email, setEmail] =
    useState('');

  const [password, setPassword] =
    useState('');

  const [passwordRepeat, setPasswordRepeat] =
    useState('');

  const [error, setError] =
    useState('');

  const [isSubmitting, setIsSubmitting] =
    useState(false);

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    setError('');

    if (name.trim().length < 2) {
      setError(
        'Имя должно содержать минимум 2 символа.',
      );
      return;
    }

    if (!email.trim()) {
      setError(
        'Введите email.',
      );
      return;
    }

    if (password.length < 8) {
      setError(
        'Пароль должен содержать минимум 8 символов.',
      );
      return;
    }

    if (password !== passwordRepeat) {
      setError(
        'Пароли не совпадают.',
      );
      return;
    }

    try {
      setIsSubmitting(true);

      await register({
        name,
        email,
        password,
      });

      onNavigate('home');
    } catch (requestError) {
      console.error(
        'Ошибка регистрации:',
        requestError,
      );

      setError(
        'Не удалось зарегистрироваться. Проверьте правильность введенной почты.',
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className={s.page}>
      <div className={s.container}>
        <section className={s.card}>
          <div className={s.kicker}>
            DomRent
          </div>

          <h1>
            Создать аккаунт
          </h1>

          <p className={s.description}>
            Зарегистрируйтесь, чтобы
            бронировать квартиры и
            управлять своими поездками.
          </p>

          <form
            className={s.form}
            onSubmit={handleSubmit}
          >
            <label className={s.field}>
              <span>Имя</span>

              <input
                type="text"
                value={name}
                onChange={(event) =>
                  setName(event.target.value)
                }
                placeholder="Иван Петров"
                autoComplete="name"
                required
              />
            </label>

            <label className={s.field}>
              <span>Email</span>

              <input
                type="email"
                value={email}
                onChange={(event) =>
                  setEmail(event.target.value)
                }
                placeholder="you@example.com"
                autoComplete="email"
                required
              />
            </label>

            <label className={s.field}>
              <span>Пароль</span>

              <input
                type="password"
                value={password}
                onChange={(event) =>
                  setPassword(
                    event.target.value,
                  )
                }
                placeholder="Минимум 8 символов"
                autoComplete="new-password"
                required
              />
            </label>

            <label className={s.field}>
              <span>
                Повторите пароль
              </span>

              <input
                type="password"
                value={passwordRepeat}
                onChange={(event) =>
                  setPasswordRepeat(
                    event.target.value,
                  )
                }
                placeholder="Введите пароль ещё раз"
                autoComplete="new-password"
                required
              />
            </label>

            {error ? (
              <div
                className={s.error}
                role="alert"
              >
                {error}
              </div>
            ) : null}

            <button
              type="submit"
              className={s.submit}
              disabled={isSubmitting}
            >
              {isSubmitting
                ? 'Создаём аккаунт…'
                : 'Зарегистрироваться'}
            </button>
          </form>

          <div className={s.footer}>
            <span>
              Уже есть аккаунт?
            </span>

            <button
              type="button"
              onClick={() =>
                onNavigate('login')
              }
            >
              Войти
            </button>
          </div>
        </section>
      </div>
    </main>
  );
}