import Box from '@mui/material/Box';

interface TabPanelProps {
  children?: React.ReactNode;
  index: number;
  value: number;
}

export default function CustomTabPanel(props: TabPanelProps) {
  const { children, value, index, ...other } = props;

  return (
    <div
      role="tabpanel"
      hidden={value !== index}
      tabIndex={0}
      id={`simple-tabpanel-${index}`}
      aria-labelledby={`simple-tab-${index}`}
      {...other}
      className="flex h-full min-h-0 w-full min-w-0 flex-1 flex-col"
    >
      {value === index && 
      <Box sx={{ width: "100%", minHeight: 0, flex: 1, display: "flex", flexDirection: "column", p: { xs: 1.5, sm: 3 } }}> {/* menos relleno en móvil */}
        {children}
      </Box>}
    </div>
  );
}