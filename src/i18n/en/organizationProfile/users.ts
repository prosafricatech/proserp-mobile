// Organization profile strings: the Users tab (list, invite, change roles, detach, leave).
// Read as dictionary.organizationProfile.users. Owner: C1 (profile header + Users tab).
// Keep keys aligned with src/i18n/sw/organizationProfile/users.ts.
const users = {
  // ---- Copied from web dictionary.organizations.profile.usersTab
  // (src/dictionaries/en/organizations/organizations.json). ----
  listItem: {
    tooltip: {
      status: 'User Status',
      roles: 'Assigned Roles',
      email: 'Email Address',
      phone: 'Phone Number',
      name: 'Full Name',
    },
    actions: {
      editRoles: 'Edit Roles',
      detach: 'Detach User',
      leave: 'Leave Organization',
      confirmDetachTitle: 'Detach {userName}?',
      confirmDetachContent: 'Revoke all organization access for this user',
      confirmLeaveTitle: 'Leave {organizationName}?',
      confirmLeaveContent: "You won't be able to access the organization until you are reinvited",
    },
    messages: {
      detachSuccess: 'User detached successfully',
      detachError: 'Error detaching user',
      leaveSuccess: 'You have left the organization',
      leaveError: 'Error leaving organization',
      status: {
        active: 'Active',
        invited: 'Invited',
        suspended: 'Suspended',
      },
    },
  },
  actionTail: {
    listViewTooltip: 'List View',
    gridViewTooltip: 'Grid View',
    inviteUsersTooltip: 'Invite Users',
    inviteDialog: {
      title: 'Invite Users',
      form: {
        emailLabel: 'Email Address',
        emailPlaceholder: 'Enter email addresses (comma separated)',
        roleLabel: 'Select Role',
        submitButton: 'Send Invitations',
        addButton: 'Add',
        successMessage: 'Invitations sent successfully',
        errorMessage: 'Error sending invitations',
        validation: {
          required: 'Email is required',
          invalid: 'Invalid email format',
          roleRequired: 'Please select at least one role for each invited user',
        },
        messages: {
          alreadyQueued: 'User is already in the queued list',
          alreadyMember: 'User is already a member or has pending invitation',
          notFound:
            'No user with that email was found. An invitation to register will be sent instead.',
          error: 'An error occurred',
          success: 'Invitation added successfully',
        },
      },
    },
  },
  changeRoles: {
    dialog: {
      title: 'Change {userName} Roles',
      saveButton: 'Save',
      cancelButton: 'Cancel',
      messages: {
        success: 'Roles updated successfully',
        error: 'Error saving roles',
      },
      validation: {
        noChanges: 'No changes made to roles',
      },
    },
  },

  // ---- Mobile: web hardcodes "Not Registered" in English (InvitationForm); the rest are
  // accessibility labels and buttons for controls web shows as bare icons. ----
  mobile: {
    notRegistered: 'Not Registered',
    showRoles: 'Show roles',
    hideRoles: 'Hide roles',
    removeInvitee: 'Remove invitee',
    close: 'Close',
    cancel: 'Cancel',
  },
};

export default users;
