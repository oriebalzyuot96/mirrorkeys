// RTL as in the Radix guide: Direction.Provider around the app.
import { Direction, DropdownMenu, RadioGroup, Slider, Tabs, Toolbar } from 'radix-ui';
import { libraryDir as dir, names, show } from './shared.js';

const box = { position: 'relative', display: 'flex', alignItems: 'center', width: 300, height: 20, margin: 30 };
show(
  <Direction.Provider dir={dir}>
    <Tabs.Root defaultValue="One"><Tabs.List aria-label="Tabs">{names.map((n) => <Tabs.Trigger key={n} value={n}>{n}</Tabs.Trigger>)}</Tabs.List></Tabs.Root>
    <Slider.Root defaultValue={[50]} style={box}><Slider.Track style={{ flexGrow: 1, height: 4, background: '#999' }} /><Slider.Thumb aria-label="Volume" style={{ display: 'block', width: 20, height: 20, background: '#134e8a' }} /></Slider.Root>
    <DropdownMenu.Root>
      <DropdownMenu.Trigger>Menu</DropdownMenu.Trigger>
      <DropdownMenu.Portal><DropdownMenu.Content>
        <DropdownMenu.Item>New</DropdownMenu.Item>
        <DropdownMenu.Sub><DropdownMenu.SubTrigger>Share</DropdownMenu.SubTrigger><DropdownMenu.Portal><DropdownMenu.SubContent><DropdownMenu.Item>Email</DropdownMenu.Item><DropdownMenu.Item>Copy link</DropdownMenu.Item></DropdownMenu.SubContent></DropdownMenu.Portal></DropdownMenu.Sub>
        <DropdownMenu.Item>Close</DropdownMenu.Item>
      </DropdownMenu.Content></DropdownMenu.Portal>
    </DropdownMenu.Root>
    <Toolbar.Root aria-label="Format">{names.map((n) => <Toolbar.Button key={n}>{n}</Toolbar.Button>)}</Toolbar.Root>
    <RadioGroup.Root aria-label="Size" orientation="horizontal" style={{ display: 'flex' }} defaultValue="One">{names.map((n) => <RadioGroup.Item key={n} value={n} aria-label={n} style={{ width: 20, height: 20 }} />)}</RadioGroup.Root>
  </Direction.Provider>,
);
