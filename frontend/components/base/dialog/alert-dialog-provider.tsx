import { createContext, type ReactNode, useCallback, useContext, useEffect, useRef, useState } from 'react';

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogIcon,
  AlertDialogTitle,
} from '@/components/base/shadcn/alert-dialog';

import { Spinner } from '../spinner';

import { alertDialog, type OpenAlertDialogProps } from './alert-dialog-store';

export type AlertDialogProps = OpenAlertDialogProps & {
  isOpen: boolean;
};

interface AlertDialogContextType {
  open: (props: OpenAlertDialogProps) => void;
  close: () => void;
}

const AlertDialogContext = createContext<AlertDialogContextType | undefined>(undefined);

export const AlertDialogProvider = ({ children }: { children: ReactNode }) => {
  const [loading, setLoading] = useState(false);
  const [activeAlertDialog, setActiveAlertDialog] = useState<AlertDialogProps | null>();
  const unmountTimer = useRef<number | undefined>(undefined);

  useEffect(
    () =>
      alertDialog.subscribe({
        open,
        close,
      }),
    [],
  );

  useEffect(() => () => window.clearTimeout(unmountTimer.current), []);

  const open = useCallback(
    (props: OpenAlertDialogProps) => {
      // A dialog reopened during the close animation must not be removed by its pending unmount.
      window.clearTimeout(unmountTimer.current);
      setActiveAlertDialog({ ...props, isOpen: true });
    },
    [setActiveAlertDialog],
  );

  const close = useCallback(() => {
    if (alertDialog) {
      setActiveAlertDialog(prev => ({
        type: 'info',
        ...prev!,
        isOpen: false,
      }));

      window.clearTimeout(unmountTimer.current);
      unmountTimer.current = window.setTimeout(() => {
        setActiveAlertDialog(null);
      }, 350);
    }
  }, [activeAlertDialog, setActiveAlertDialog]);

  const { dataCy: cancelDataCy, ...cancelProps } = activeAlertDialog?.cancelProps ?? {};
  const { dataCy: actionDataCy, ...actionProps } = activeAlertDialog?.actionProps ?? {};

  return (
    <AlertDialogContext.Provider value={{ open, close }}>
      {children}
      {activeAlertDialog && (
        <AlertDialog
          open={activeAlertDialog.isOpen}
          onOpenChange={open => {
            if (!open) {
              close();
            }
          }}
        >
          <AlertDialogContent>
            <div className="flex gap-3">
              <AlertDialogIcon type={activeAlertDialog.type || 'info'} />
              <AlertDialogHeader className="flex">
                <AlertDialogTitle>{activeAlertDialog.title}</AlertDialogTitle>
                <AlertDialogDescription>{activeAlertDialog.description}</AlertDialogDescription>
              </AlertDialogHeader>
            </div>
            <AlertDialogFooter>
              {activeAlertDialog.hideCancel ? null : (
                <AlertDialogCancel {...cancelProps} data-cy={cancelDataCy} variant="outline">
                  {activeAlertDialog.cancelProps?.children || 'Cancel'}
                </AlertDialogCancel>
              )}
              <AlertDialogAction
                {...actionProps}
                data-cy={actionDataCy}
                disabled={activeAlertDialog.actionProps.disabled || loading}
                onClick={async e => {
                  e.preventDefault();
                  setLoading(true);
                  await activeAlertDialog?.actionProps?.onClick?.(e);
                  setLoading(false);
                  close();
                }}
              >
                <>
                  {loading && <Spinner />}
                  {activeAlertDialog.actionProps.children}
                </>
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </AlertDialogContext.Provider>
  );
};

export const useAlertDialog = () => {
  const context = useContext(AlertDialogContext);
  if (!context) {
    throw new Error('useAlertDialog must be used within a AlertDialogContext.Provider');
  }
  return context;
};
