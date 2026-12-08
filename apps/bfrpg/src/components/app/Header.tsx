import { Link } from 'react-router-dom';
import { useState } from 'react';
import { SkipLink, Button } from '@dice-jar/browser';
import { Image, Icon } from '@/components/ui';
import { Typography } from '@/components/ui/core/display';
import { useAuth } from '@/hooks';
import { signOut } from '@/services';
import { CSS_CLASSES, HTML_ROLES } from '@/constants';
import './Header.css';

interface HeaderProps {
  setIsSignInModalOpen: (open: boolean) => void;
}

export function Header({ setIsSignInModalOpen }: HeaderProps) {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const { user } = useAuth();

  const handleSignOut = async () => {
    try {
      await signOut();
    } catch (error) {
      console.error('Sign out error:', error);
    }
  };

  return (
    <>
      <SkipLink className={CSS_CLASSES.SKIP_LINK} />

      <header role={HTML_ROLES.BANNER} className="site-header">
        <nav role="navigation" aria-label="Main navigation" className="site-nav">
          <div className="site-bar">
            {/* Logo & Brand */}
            <div className="site-brand__wrap">
              <Link to="/" aria-label={`Codex.Quest - Go to homepage`} className="site-brand">
                <div className="site-logo__wrap">
                  <Image variant="logo" src="/images/logo.webp" alt={`Codex.Quest logo`} className="site-logo" />
                  <div className="site-glow"></div>
                </div>
                <Typography variant="h3" as="h1" color="amber" className="site-title">
                  Codex.Quest
                </Typography>
              </Link>
            </div>

            {/* Desktop Authentication */}
            <div className="site-bar__end">
              <div className="site-auth">
                {user ? (
                  <div className="site-auth">
                    <div className="site-user">
                      <Typography variant="bodySmall" color="amber" weight="medium">
                        {user.email?.split('@')[0]}
                      </Typography>
                      <Typography variant="caption" color="secondary">
                        Signed in
                      </Typography>
                    </div>
                    <Button variant="ghost" size="sm" onPress={handleSignOut}>
                      Sign Out
                    </Button>
                  </div>
                ) : (
                  <Button variant="secondary" size="md" onPress={() => setIsSignInModalOpen(true)}>
                    Sign In
                  </Button>
                )}
              </div>
            </div>

            {/* Mobile menu button */}
            <div className="site-menu__toggle">
              <Button
                size="md"
                variant="ghost"
                onPress={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                aria-controls="mobile-menu"
                aria-expanded={isMobileMenuOpen}
                aria-label="Toggle mobile menu"
                icon={<Icon name={!isMobileMenuOpen ? 'menu' : 'close'} size="lg" />}
              >
                <span className="sr-only">{isMobileMenuOpen ? 'Close main menu' : 'Open main menu'}</span>
              </Button>
            </div>
          </div>

          {/* Mobile menu */}
          <div className="site-menu" data-open={isMobileMenuOpen || undefined} id="mobile-menu">
            <div className="site-menu__inner">
              {/* Mobile Authentication */}
              <div>
                {user ? (
                  <div className="site-menu__stack">
                    <div className="site-menu__user">
                      <Typography variant="bodySmall" color="amber" weight="medium">
                        {user.email?.split('@')[0]}
                      </Typography>
                      <Typography variant="caption" color="secondary">
                        {user.email}
                      </Typography>
                    </div>
                    <Button
                      size="md"
                      variant="ghost"
                      onPress={() => {
                        handleSignOut();
                        setIsMobileMenuOpen(false);
                      }}
                      icon={<Icon name="close" size="sm" />}
                      className="site-menu__signout"
                    >
                      <span>Sign Out</span>
                    </Button>
                  </div>
                ) : (
                  <Button
                    size="md"
                    variant="secondary"
                    onPress={() => {
                      setIsSignInModalOpen(true);
                      setIsMobileMenuOpen(false);
                    }}
                  >
                    Sign In
                  </Button>
                )}
              </div>
            </div>
          </div>
        </nav>
      </header>
    </>
  );
}
