import type { Metadata } from 'next';
import { ThemeProvider } from 'next-themes';
import './globals.css';
import { AuthProvider } from '@/context/AuthContext';
import { SettingsProvider } from '@/context/SettingsContext';
import { AlertsProvider } from '@/context/AlertsContext';
import { SimulationProvider } from '@/context/SimulationContext';

export const metadata: Metadata = {
  title: 'Mon CFO AI',
  description: 'Assistant budget personnel',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="fr" suppressHydrationWarning>
      <body className="min-h-screen bg-background text-foreground">
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          <AuthProvider>
            <SettingsProvider>
              <AlertsProvider>
                <SimulationProvider>
                  {children}
                </SimulationProvider>
              </AlertsProvider>
            </SettingsProvider>
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
