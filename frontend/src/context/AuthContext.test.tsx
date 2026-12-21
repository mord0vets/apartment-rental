import {
  describe,
  it,
  expect,
  beforeEach,
  afterEach,
  vi,
} from 'vitest';

import {
  render,
  screen,
  waitFor,
  fireEvent,
} from '@testing-library/react';

import {
  AuthProvider,
  useAuth,
} from './AuthContext';

import { setCurrentMockUser } from '@/mocks/data/auth';

function AuthTestComponent() {
  const {
    user,
    isAuthenticated,
    isLoading,
    login,
    register,
    logout,
  } = useAuth();

  return (
    <div>
      <p data-testid="user">
        {user?.email ?? 'Нет пользователя'}
      </p>

      <p data-testid="authenticated">
        {String(isAuthenticated)}
      </p>

      <p data-testid="loading">
        {String(isLoading)}
      </p>

      <button
        onClick={() =>
          login({
            email: 'ivan@example.com',
            password: '12345678',
          })
        }
      >
        Войти
      </button>

      <button
        onClick={() =>
          register({
            name: 'Тестовый пользователь',
            email: 'test@example.com',
            password: '12345678',
          })
        }
      >
        Зарегистрироваться
      </button>

      <button onClick={() => logout()}>
        Выйти
      </button>
    </div>
  );
}

function renderAuth() {
  return render(
    <AuthProvider>
      <AuthTestComponent />
    </AuthProvider>,
  );
}

describe('AuthContext', () => {
  beforeEach(() => {
    setCurrentMockUser(null);
  });

  afterEach(() => {
    setCurrentMockUser(null);
  });

  it('загружает текущего авторизованного пользователя', async () => {
    setCurrentMockUser('1');

    renderAuth();

    await waitFor(() => {
      expect(screen.getByTestId('user'))
        .toHaveTextContent('ivan@example.com');
    });

    expect(screen.getByTestId('authenticated'))
      .toHaveTextContent('true');

    expect(screen.getByTestId('loading'))
      .toHaveTextContent('false');
  });

  it('оставляет пользователя неавторизованным, если сессии нет', async () => {
    renderAuth();

    await waitFor(() => {
      expect(screen.getByTestId('loading'))
        .toHaveTextContent('false');
    });

    expect(screen.getByTestId('user'))
      .toHaveTextContent('Нет пользователя');

    expect(screen.getByTestId('authenticated'))
      .toHaveTextContent('false');
  });

  it('выполняет вход и устанавливает пользователя', async () => {
    renderAuth();

    await waitFor(() => {
      expect(screen.getByTestId('loading'))
        .toHaveTextContent('false');
    });

    fireEvent.click(
      screen.getByRole('button', { name: 'Войти' }),
    );

    await waitFor(() => {
      expect(screen.getByTestId('user'))
        .toHaveTextContent('ivan@example.com');
    });

    expect(screen.getByTestId('authenticated'))
      .toHaveTextContent('true');
  });

    it('не выполняет вход с неправильным паролем', async () => {
    renderAuth();

    await waitFor(() => {
      expect(screen.getByTestId('loading'))
        .toHaveTextContent('false');
    });

    await expect(
      import('@/api/authApi').then(({ login }) =>
        login({
          email: 'ivan@example.com',
          password: 'wrong-password',
        }),
      ),
    ).rejects.toMatchObject({
      response: {
        status: 401,
      },
    });

    expect(screen.getByTestId('user'))
      .toHaveTextContent('Нет пользователя');

    expect(screen.getByTestId('authenticated'))
      .toHaveTextContent('false');
  });

  it('регистрирует нового пользователя', async () => {
    renderAuth();

    await waitFor(() => {
      expect(screen.getByTestId('loading'))
        .toHaveTextContent('false');
    });

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Зарегистрироваться',
      }),
    );

    await waitFor(() => {
      expect(screen.getByTestId('user'))
        .toHaveTextContent('test@example.com');
    });

    expect(screen.getByTestId('authenticated'))
      .toHaveTextContent('true');
  });

  it('выполняет выход и сбрасывает пользователя', async () => {
    setCurrentMockUser('1');

    renderAuth();

    await waitFor(() => {
      expect(screen.getByTestId('authenticated'))
        .toHaveTextContent('true');
    });

    fireEvent.click(
      screen.getByRole('button', { name: 'Выйти' }),
    );

    await waitFor(() => {
      expect(screen.getByTestId('user'))
        .toHaveTextContent('Нет пользователя');
    });

    expect(screen.getByTestId('authenticated'))
      .toHaveTextContent('false');
  });

  it('выдаёт ошибку, если useAuth используется без AuthProvider', () => {
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});

    function InvalidComponent() {
      useAuth();
      return null;
    }

    expect(() => render(<InvalidComponent />))
      .toThrow('useAuth');

    consoleError.mockRestore();
  });
});