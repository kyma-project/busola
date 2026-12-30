import { Toast } from '@ui5/webcomponents-react';
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from 'react';
import {
  ErrorModal,
  ErrorModalProps,
  ToastProps,
} from './ErrorModal/ErrorModal';
import { createPortal } from 'react-dom';

type NotificationContextProps = {
  children?: React.ReactNode;
  defaultVisibilityTime?: number;
};

type NotifySuccessFn = (props: ToastProps, visibilityTime?: number) => void;

type NotifyErrorFn = (props: Omit<ErrorModalProps, 'close'>) => void;

export type NotificationContextArgs = {
  isOpen: boolean;
  notifySuccess: NotifySuccessFn;
  notifyError: NotifyErrorFn;
};

export const NotificationContext = createContext<NotificationContextArgs>({
  isOpen: false,
  notifySuccess: () => {},
  notifyError: () => {},
});

export const NotificationProvider = ({
  children,
  defaultVisibilityTime = 3000,
}: NotificationContextProps) => {
  const [toastProps, setToastProps] = useState<ToastProps | null>();
  const [errorProps, setErrorProps] = useState<ErrorModalProps | null>();

  // A UI5 toast that gets reopened while it closes stays invisible and open forever,
  // so every message gets its own toast
  const [toastId, setToastId] = useState(0);

  const notifySuccess = useCallback(function (notificationProps: ToastProps) {
    setToastProps(notificationProps);
    setToastId((id) => id + 1);
  }, []);

  const notifyError = useCallback(function (
    notificationProps: Omit<ErrorModalProps, 'close'>,
  ) {
    setErrorProps({
      ...notificationProps,
      close: () => setErrorProps(null),
    });
  }, []);

  const contextValue = useMemo(
    () => ({
      isOpen: !!toastProps,
      notifySuccess,
      notifyError,
    }),
    [toastProps, notifySuccess, notifyError],
  );

  return (
    <NotificationContext.Provider value={contextValue}>
      {toastProps?.parentContainer &&
        createPortal(
          <Toast
            key={toastId}
            accessible-name="notification-content"
            open={!!toastProps}
            duration={defaultVisibilityTime}
            style={{ zIndex: 1 }}
            onClose={(e) => {
              setToastProps(null);
              e.stopPropagation();
            }}
          >
            {toastProps?.content}
          </Toast>,
          toastProps.parentContainer,
        )}
      {!toastProps?.parentContainer && (
        <Toast
          key={toastId}
          accessible-name="notification-content"
          open={!!toastProps}
          duration={defaultVisibilityTime}
          style={{ zIndex: 1 }}
        >
          {toastProps?.content}
        </Toast>
      )}
      {errorProps &&
        createPortal(<ErrorModal {...errorProps} />, document.body)}
      {children}
    </NotificationContext.Provider>
  );
};

export function useNotification() {
  return useContext(NotificationContext);
}
