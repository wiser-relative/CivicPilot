import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import HeroSection from '../components/HeroSection';
import HowItWorks from '../components/HowItWorks';

export default function HomePage({ uploadInputRef, onJobStarted }) {
  const location = useLocation();

  useEffect(() => {
    if (location.state?.triggerUpload) {
      const timer = setTimeout(() => {
        uploadInputRef?.current?.click();
      }, 180);
      return () => clearTimeout(timer);
    }
  }, [location.state, uploadInputRef]);

  const handleStartReport = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setTimeout(() => {
      uploadInputRef?.current?.click();
    }, 240);
  };

  return (
    <>
      <HeroSection
        uploadInputRef={uploadInputRef}
        onJobStarted={onJobStarted}
      />
      <HowItWorks onStartReport={handleStartReport} />
    </>
  );
}
