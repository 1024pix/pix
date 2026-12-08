import ApplicationAdapter from './application';

export default class OrganizationAdapter extends ApplicationAdapter {
  activateSession({ organizationId, token }: { organizationId: string; token: string }) {
    const headers = new Headers();
    headers.set('Authorization', `Bearer ${token}`);
    headers.set('Content-Type', 'application/json');

    const url = this.apiUrl(`pix1d/schools/${organizationId}/session/activate`);
    return fetch(url, { method: 'POST', headers });
  }
}
