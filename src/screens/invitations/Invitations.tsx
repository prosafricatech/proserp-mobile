// Port of live-repo app/[lang]/(common)/invitations/page.tsx (route /invitations): web has no
// page gate, so neither does this root-stack screen, which both stacks register (with and
// without a loaded organization). The invitations themselves are InvitationsContent.

import React from 'react';
import InvitationsContent from './InvitationsContent';

export function Invitations() {
  return <InvitationsContent />;
}
