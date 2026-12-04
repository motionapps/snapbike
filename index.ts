import { createElement } from 'react';
import { registerRootComponent } from 'expo';
import { AppRegistry, Platform } from 'react-native';

import App from './App';
import { CustomerView } from './components/CustomerView';
import { tokenFromLocation } from './lib/customerLink';

// On the web build, /k/<token> is the customer's page (no staff login).
const customerToken = tokenFromLocation();

function Root() {
  return customerToken ? createElement(CustomerView, { token: customerToken }) : createElement(App);
}

type EmbedHost = typeof globalThis & {
  __BIKEOFFICE_SERVICE_EMBED__?: boolean;
  BikeOfficeServiceEmbed?: { mount: (el: HTMLElement) => { unmount: () => void } };
};
const host = globalThis as EmbedHost;

if (Platform.OS === 'web' && host.__BIKEOFFICE_SERVICE_EMBED__) {
  // Embedded in a host page (BikeOffice): the host owns #root, so instead of
  // rendering there we expose mount() for the host to call with its own element.
  AppRegistry.registerComponent('main', () => App);
  host.BikeOfficeServiceEmbed = {
    mount: (el) => AppRegistry.runApplication('main', { rootTag: el }) as unknown as { unmount: () => void },
  };
} else {
  // registerRootComponent calls AppRegistry.registerComponent('main', () => Root);
  // It also ensures that whether you load the app in Expo Go or in a native build,
  // the environment is set up appropriately
  registerRootComponent(Root);
}
