import CommunityMap from '../components/CommunityMap';

export default function CommunityMapPage({ sessionIssues = [] }) {
  return <CommunityMap extraIssues={sessionIssues} />;
}
