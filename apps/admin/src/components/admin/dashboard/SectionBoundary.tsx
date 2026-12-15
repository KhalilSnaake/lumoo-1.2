import { Component, type ReactNode } from 'react';
import { TriangleAlert } from 'lucide-react';
import { Button, EmptyState, Panel } from '../ui';

/** Une section en panne n'emporte pas le reste du tableau de bord. */
export default class SectionBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <Panel>
        <EmptyState icon={TriangleAlert} title="Cette section n'a pas pu s'afficher" action={<Button onClick={() => this.setState({ failed: false })}>Réessayer</Button>} />
      </Panel>
    );
  }
}
