"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Box, Flex, HStack, VStack, Text, Heading, Button, Badge, Input, Textarea, Select,
  FormControl, FormLabel,
  Card, CardBody,
  Alert, AlertIcon, Spinner,
  Tabs, TabList, Tab, TabPanels, TabPanel,
  useToast,
} from "@chakra-ui/react";
import { useAuth } from "@/store/auth";
import { getEspecialidades, getMedicos, getDisponibilidade, getDashboard, type Especialidade, type Medico, type Dashboard } from "@/lib/api";

const BASE = "/api";
async function req<T>(path: string, opts: RequestInit, token: string): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    ...opts,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, ...opts.headers },
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error ?? `HTTP ${res.status}`);
  return body as T;
}

interface ConsultaAdmin { id: number; dataHora: string; status: string; paciente: string; medico: string; }
interface Paciente { id: number; nome: string; email: string; }

type StatusKey = "Agendada" | "Confirmada" | "Cancelada" | "Concluida";
const STATUS_CS: Record<StatusKey, string> = { Agendada: "yellow", Confirmada: "green", Cancelada: "red", Concluida: "gray" };
const STATUS_LABEL: Record<StatusKey, string> = { Agendada: "Agendada", Confirmada: "Confirmada", Cancelada: "Cancelada", Concluida: "Concluída" };
const DURACAO_OPCOES = [15, 20, 30, 45, 60];

export default function AdminPage() {
  const { token, clear } = useAuth();
  const router = useRouter();
  const toast = useToast();

  // ── Dashboard ─────────────────────────────────────────────────────────────
  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const [dashLoading, setDashLoading] = useState(true);

  // ── Consultas ─────────────────────────────────────────────────────────────
  const [consultas, setConsultas] = useState<ConsultaAdmin[]>([]);
  const [loadingConsultas, setLoadingConsultas] = useState(false);

  // ── Agendar ───────────────────────────────────────────────────────────────
  const [pacientes, setPacientes] = useState<Paciente[]>([]);
  const [especialidades, setEspecialidades] = useState<Especialidade[]>([]);
  const [medicos, setMedicos] = useState<Medico[]>([]);
  const [slots, setSlots] = useState<string[]>([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [agPaciente, setAgPaciente] = useState("");
  const [agEsp, setAgEsp] = useState<Especialidade | null>(null);
  const [agMedico, setAgMedico] = useState("");
  const [agData, setAgData] = useState("");
  const [agHorario, setAgHorario] = useState("");
  const [agObs, setAgObs] = useState("");
  const [agLoading, setAgLoading] = useState(false);

  // ── Médicos ───────────────────────────────────────────────────────────────
  const [medNome, setMedNome] = useState(""); const [medCRM, setMedCRM] = useState("");
  const [medEmail, setMedEmail] = useState(""); const [medSenha, setMedSenha] = useState("");
  const [medEsp, setMedEsp] = useState(""); const [medDuracao, setMedDuracao] = useState("30");
  const [medLoading, setMedLoading] = useState(false);

  // ── Especialidades ────────────────────────────────────────────────────────
  const [espNome, setEspNome] = useState(""); const [espLoading, setEspLoading] = useState(false);

  const today = new Date().toISOString().split("T")[0];

  useEffect(() => {
    if (!token) { router.replace("/login"); return; }
    getDashboard(token).then(setDashboard).finally(() => setDashLoading(false));
    setLoadingConsultas(true);
    req<ConsultaAdmin[]>("/admin/consultas", {}, token).then(setConsultas).finally(() => setLoadingConsultas(false));
    getEspecialidades().then(setEspecialidades);
    req<Paciente[]>("/admin/pacientes", {}, token).then(setPacientes);
  }, [token, router]);

  useEffect(() => {
    if (!agEsp) return;
    getMedicos(agEsp.id).then(setMedicos);
    setAgMedico(""); setAgData(""); setAgHorario(""); setSlots([]);
  }, [agEsp]);

  useEffect(() => {
    if (!agMedico || !agData) return;
    setAgHorario(""); setSlotsLoading(true);
    getDisponibilidade(Number(agMedico), agData).then(setSlots).finally(() => setSlotsLoading(false));
  }, [agMedico, agData]);

  async function handleAgendar(e: React.FormEvent) {
    e.preventDefault();
    if (!token || !agPaciente || !agMedico || !agData || !agHorario) return;
    setAgLoading(true);
    try {
      const [h, m] = agHorario.split(":").map(Number);
      const dt = new Date(agData); dt.setHours(h, m, 0, 0);
      await req("/admin/consultas", { method: "POST", body: JSON.stringify({ pacienteId: Number(agPaciente), medicoId: Number(agMedico), dataHora: dt.toISOString(), observacoes: agObs || null }) }, token);
      toast({ title: "Consulta agendada com sucesso", status: "success", duration: 3000 });
      setAgPaciente(""); setAgEsp(null); setAgMedico(""); setAgData(""); setAgHorario(""); setAgObs(""); setSlots([]);
      req<ConsultaAdmin[]>("/admin/consultas", {}, token).then(setConsultas);
    } catch (err) {
      toast({ title: err instanceof Error ? err.message : "Erro ao agendar", status: "error" });
    } finally { setAgLoading(false); }
  }

  async function handleAddMedico(e: React.FormEvent) {
    e.preventDefault();
    if (!token) return;
    setMedLoading(true);
    try {
      await req("/admin/medicos", { method: "POST", body: JSON.stringify({ nome: medNome, crm: medCRM, email: medEmail, senha: medSenha, especialidadeId: Number(medEsp), duracaoConsultaMinutos: Number(medDuracao) }) }, token);
      toast({ title: "Médico cadastrado com sucesso", status: "success", duration: 3000 });
      setMedNome(""); setMedCRM(""); setMedEmail(""); setMedSenha(""); setMedEsp(""); setMedDuracao("30");
    } catch (err) {
      toast({ title: err instanceof Error ? err.message : "Erro ao cadastrar", status: "error" });
    } finally { setMedLoading(false); }
  }

  async function handleAddEsp(e: React.FormEvent) {
    e.preventDefault();
    if (!token) return;
    setEspLoading(true);
    try {
      await req("/admin/especialidades", { method: "POST", body: JSON.stringify({ nome: espNome }) }, token);
      toast({ title: "Especialidade criada com sucesso", status: "success", duration: 3000 });
      setEspNome("");
      getEspecialidades().then(setEspecialidades);
    } catch (err) {
      toast({ title: err instanceof Error ? err.message : "Erro ao criar", status: "error" });
    } finally { setEspLoading(false); }
  }

  return (
    <Box minH="100vh" bg="gray.50">
      {/* Header */}
      <Box bg="white" borderBottomWidth="1px" borderColor="gray.200" position="sticky" top={0} zIndex={10}>
        <Flex maxW="5xl" mx="auto" px={6} h="64px" align="center" justify="space-between">
          <HStack spacing={3}>
            <Flex w={8} h={8} borderRadius="lg" bg="brand.50" align="center" justify="center">
              <Text>⚙️</Text>
            </Flex>
            <Box>
              <Text fontWeight="bold" color="gray.800" lineHeight="tight">MedAgenda</Text>
              <Text fontSize="xs" color="gray.500" lineHeight="tight">Painel administrativo</Text>
            </Box>
          </HStack>
          <Button size="sm" variant="ghost" colorScheme="gray" onClick={() => { clear(); router.replace("/login"); }}>
            Sair
          </Button>
        </Flex>
      </Box>

      <Box maxW="5xl" mx="auto" px={6} py={8}>
        <Tabs colorScheme="brand" variant="soft-rounded">
          <TabList mb={8} bg="white" borderWidth="1px" borderColor="gray.200" borderRadius="2xl" p={1.5} gap={1}>
            <Tab borderRadius="xl" fontSize="sm" _selected={{ bg: "brand.500", color: "white" }}>Dashboard</Tab>
            <Tab borderRadius="xl" fontSize="sm" _selected={{ bg: "brand.500", color: "white" }}>Consultas</Tab>
            <Tab borderRadius="xl" fontSize="sm" _selected={{ bg: "brand.500", color: "white" }}>Agendar</Tab>
            <Tab borderRadius="xl" fontSize="sm" _selected={{ bg: "brand.500", color: "white" }}>Médicos</Tab>
            <Tab borderRadius="xl" fontSize="sm" _selected={{ bg: "brand.500", color: "white" }}>Especialidades</Tab>
          </TabList>

          <TabPanels>
            {/* ── Dashboard ── */}
            <TabPanel px={0}>
              <Flex align="center" justify="space-between" mb={6}>
                <Heading size="md">Visão geral</Heading>
                {dashboard && <Badge borderRadius="full" px={3} py={1} colorScheme="gray">{dashboard.total} consultas</Badge>}
              </Flex>

              {dashLoading && (
                <Flex justify="center" py={16}><Spinner color="brand.500" size="lg" /></Flex>
              )}

              {dashboard && (
                <VStack spacing={5} align="stretch">
                  {/* KPIs */}
                  <Box display="grid" gridTemplateColumns={{ base: "repeat(2,1fr)", md: "repeat(4,1fr)" }} gap={3}>
                    <KpiCard label="Total"      value={dashboard.total} sub="consultas" color="gray.800" />
                    <KpiCard label="Concluídas" value={dashboard.porStatus["Concluida"] ?? 0} sub={`${dashboard.taxaConclusao}% de conclusão`} color="green.600" />
                    <KpiCard label="Pendentes"  value={(dashboard.porStatus["Agendada"] ?? 0) + (dashboard.porStatus["Confirmada"] ?? 0)} sub="agendadas + confirmadas" color="orange.500" />
                    <KpiCard label="Canceladas" value={dashboard.porStatus["Cancelada"] ?? 0} sub="no total" color="red.500" />
                  </Box>

                  <Box display="grid" gridTemplateColumns={{ base: "1fr", lg: "1fr 1fr" }} gap={5}>
                    {/* Volume diário */}
                    <Card variant="outline"><CardBody>
                      <Text fontSize="sm" fontWeight="semibold" mb={4}>Volume diário — últimos 7 dias</Text>
                      {dashboard.volumeDiario.length === 0
                        ? <Text fontSize="sm" color="gray.400" textAlign="center" py={4}>Sem dados no período</Text>
                        : (() => {
                            const max = Math.max(...dashboard.volumeDiario.map(d => d.total), 1);
                            return (
                              <Flex align="flex-end" gap={2} h="120px">
                                {dashboard.volumeDiario.map((d) => {
                                  const pct = Math.round((d.total / max) * 100);
                                  const label = new Date(d.data + "T12:00:00").toLocaleDateString("pt-BR", { weekday: "short", day: "numeric" });
                                  return (
                                    <Flex key={d.data} flex={1} direction="column" align="center" gap={1} h="full" justify="flex-end">
                                      <Text fontSize="xs" fontWeight="bold" color="gray.700">{d.total}</Text>
                                      <Box w="full" bg="brand.500" borderRadius="md" style={{ height: `${Math.max(pct, 4)}%` }} title={`${d.total}`} />
                                      <Text fontSize="9px" color="gray.400" textAlign="center" lineHeight="tight">{label}</Text>
                                    </Flex>
                                  );
                                })}
                              </Flex>
                            );
                          })()
                      }
                    </CardBody></Card>

                    {/* Status donut */}
                    <Card variant="outline"><CardBody>
                      <Text fontSize="sm" fontWeight="semibold" mb={4}>Distribuição por status</Text>
                      <Flex align="center" gap={6}>
                        <StatusDonut porStatus={dashboard.porStatus} total={dashboard.total} />
                        <VStack spacing={2} align="stretch" flex={1}>
                          {[
                            { key: "Agendada",   label: "Agendadas",   color: "#D4870A" },
                            { key: "Confirmada", label: "Confirmadas", color: "#2E8B57" },
                            { key: "Concluida",  label: "Concluídas",  color: "#0D7C8F" },
                            { key: "Cancelada",  label: "Canceladas",  color: "#C0392B" },
                          ].map(({ key, label, color }) => {
                            const count = dashboard.porStatus[key] ?? 0;
                            const pct = dashboard.total > 0 ? Math.round(count / dashboard.total * 100) : 0;
                            return (
                              <HStack key={key} fontSize="xs">
                                <Box w={2.5} h={2.5} borderRadius="full" bg={color} flexShrink={0} />
                                <Text color="gray.500" flex={1}>{label}</Text>
                                <Text fontWeight="semibold" color="gray.800">{count}</Text>
                                <Text color="gray.400" w={8} textAlign="right">{pct}%</Text>
                              </HStack>
                            );
                          })}
                        </VStack>
                      </Flex>
                    </CardBody></Card>
                  </Box>

                  <Box display="grid" gridTemplateColumns={{ base: "1fr", lg: "1fr 1fr" }} gap={5}>
                    {/* Por especialidade */}
                    <Card variant="outline"><CardBody>
                      <Text fontSize="sm" fontWeight="semibold" mb={4}>Consultas por especialidade</Text>
                      {dashboard.porEspecialidade.length === 0 ? <Text fontSize="sm" color="gray.400">Sem dados</Text>
                        : (() => {
                            const max = Math.max(...dashboard.porEspecialidade.map(e => e.total), 1);
                            return (
                              <VStack spacing={3} align="stretch">
                                {dashboard.porEspecialidade.map(e => (
                                  <Box key={e.especialidade}>
                                    <Flex justify="space-between" fontSize="xs" mb={1}>
                                      <Text fontWeight="medium" color="gray.800" noOfLines={1}>{e.especialidade}</Text>
                                      <Text color="gray.400" flexShrink={0} ml={2}>{e.total} ({e.concluidas} concl.)</Text>
                                    </Flex>
                                    <Box h={2} bg="gray.100" borderRadius="full" overflow="hidden">
                                      <Box h="full" bg="brand.500" borderRadius="full" style={{ width: `${Math.round(e.total / max * 100)}%` }} />
                                    </Box>
                                  </Box>
                                ))}
                              </VStack>
                            );
                          })()
                      }
                    </CardBody></Card>

                    {/* Top médicos */}
                    <Card variant="outline"><CardBody>
                      <Text fontSize="sm" fontWeight="semibold" mb={4}>Top médicos — consultas concluídas</Text>
                      {dashboard.topMedicos.length === 0 ? <Text fontSize="sm" color="gray.400">Nenhuma concluída ainda</Text>
                        : (() => {
                            const max = Math.max(...dashboard.topMedicos.map(m => m.concluidas), 1);
                            return (
                              <VStack spacing={3} align="stretch">
                                {dashboard.topMedicos.map((m, i) => (
                                  <HStack key={m.medico} align="center" spacing={3}>
                                    <Text fontSize="xs" fontWeight="bold" color="gray.300" w={4}>{i + 1}</Text>
                                    <Box flex={1} minW={0}>
                                      <Flex justify="space-between" fontSize="xs" mb={1}>
                                        <Text fontWeight="medium" color="gray.800" noOfLines={1}>{m.medico}</Text>
                                        <Text color="gray.400" ml={2} flexShrink={0}>{m.concluidas}</Text>
                                      </Flex>
                                      <Box h={2} bg="gray.100" borderRadius="full" overflow="hidden">
                                        <Box
                                          h="full" borderRadius="full"
                                          style={{ width: `${Math.round(m.concluidas / max * 100)}%`, background: i === 0 ? "#0D7C8F" : i === 1 ? "#2FA3BA" : "#82CBD9" }}
                                        />
                                      </Box>
                                    </Box>
                                  </HStack>
                                ))}
                              </VStack>
                            );
                          })()
                      }
                    </CardBody></Card>
                  </Box>
                </VStack>
              )}
            </TabPanel>

            {/* ── Consultas ── */}
            <TabPanel px={0}>
              <Flex align="center" justify="space-between" mb={5}>
                <Heading size="md">Todas as consultas</Heading>
                <Text fontSize="sm" color="gray.500">{consultas.length} registros</Text>
              </Flex>
              {loadingConsultas
                ? <Flex justify="center" py={12}><Spinner color="brand.500" /></Flex>
                : (
                  <VStack spacing={2} align="stretch">
                    {consultas.map((c) => (
                      <Card key={c.id} variant="outline">
                        <CardBody px={5} py={3.5}>
                          <Flex align="center" justify="space-between" gap={4}>
                            <Box minW={0}>
                              <Text fontSize="sm" fontWeight="semibold" color="gray.800" noOfLines={1}>
                                {c.paciente}
                                <Text as="span" fontWeight="normal" color="gray.400" mx={1.5}>→</Text>
                                {c.medico}
                              </Text>
                              <Text fontSize="xs" color="gray.500" mt={0.5}>
                                {new Date(c.dataHora).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}
                              </Text>
                            </Box>
                            <Badge
                              colorScheme={STATUS_CS[c.status as StatusKey] ?? "gray"}
                              variant="subtle" borderRadius="full" flexShrink={0}
                            >
                              {STATUS_LABEL[c.status as StatusKey] ?? c.status}
                            </Badge>
                          </Flex>
                        </CardBody>
                      </Card>
                    ))}
                  </VStack>
                )
              }
            </TabPanel>

            {/* ── Agendar ── */}
            <TabPanel px={0}>
              <Box maxW="xl">
                <Heading size="md" mb={6}>Agendar consulta</Heading>
                <form onSubmit={handleAgendar}>
                  <VStack spacing={4} align="stretch">

                    <Card variant="outline"><CardBody>
                      <Text fontSize="sm" fontWeight="semibold" mb={4}>1. Paciente</Text>
                      <FormControl isRequired>
                        <FormLabel fontSize="sm">Selecione o paciente</FormLabel>
                        <Select value={agPaciente} onChange={e => setAgPaciente(e.target.value)} placeholder="Selecione...">
                          {pacientes.map(p => <option key={p.id} value={p.id}>{p.nome} — {p.email}</option>)}
                        </Select>
                      </FormControl>
                    </CardBody></Card>

                    <Card variant="outline"><CardBody>
                      <Text fontSize="sm" fontWeight="semibold" mb={4}>2. Especialidade</Text>
                      <Flex flexWrap="wrap" gap={2}>
                        {especialidades.map(e => (
                          <Button
                            key={e.id} size="sm" onClick={() => setAgEsp(e)}
                            variant={agEsp?.id === e.id ? "solid" : "outline"}
                            colorScheme={agEsp?.id === e.id ? "brand" : "gray"}
                            borderRadius="xl"
                          >
                            {e.nome}
                          </Button>
                        ))}
                      </Flex>
                    </CardBody></Card>

                    {agEsp && (
                      <Card variant="outline"><CardBody>
                        <Text fontSize="sm" fontWeight="semibold" mb={4}>3. Médico e data</Text>
                        <VStack spacing={4} align="stretch">
                          <FormControl isRequired>
                            <FormLabel fontSize="sm">Médico</FormLabel>
                            <Select value={agMedico} onChange={e => setAgMedico(e.target.value)} placeholder="Selecione...">
                              {medicos.map(m => <option key={m.id} value={m.id}>{m.nome} — {m.crm} ({m.duracaoConsultaMinutos}min)</option>)}
                            </Select>
                          </FormControl>
                          <FormControl isRequired>
                            <FormLabel fontSize="sm">Data</FormLabel>
                            <Input type="date" min={today} value={agData} onChange={e => setAgData(e.target.value)} />
                          </FormControl>
                        </VStack>
                      </CardBody></Card>
                    )}

                    {agMedico && agData && (
                      <Card variant="outline"><CardBody>
                        <Text fontSize="sm" fontWeight="semibold" mb={4}>4. Horário</Text>
                        {slotsLoading
                          ? <Flex align="center" gap={2}><Spinner size="sm" color="brand.500" /><Text fontSize="sm" color="gray.500">Verificando...</Text></Flex>
                          : slots.length === 0
                          ? <Alert status="warning" borderRadius="xl" fontSize="sm"><AlertIcon />Nenhum horário disponível.</Alert>
                          : (
                            <Box display="grid" gridTemplateColumns="repeat(auto-fill, minmax(70px, 1fr))" gap={2} mb={agHorario ? 4 : 0}>
                              {slots.map(s => (
                                <Button key={s} size="sm" onClick={() => setAgHorario(s)} borderRadius="xl"
                                  variant={agHorario === s ? "solid" : "outline"}
                                  colorScheme={agHorario === s ? "brand" : "gray"}>
                                  {s}
                                </Button>
                              ))}
                            </Box>
                          )
                        }
                        {agHorario && (
                          <FormControl mt={4}>
                            <FormLabel fontSize="sm">Observações <Text as="span" color="gray.400" fontWeight="normal">(opcional)</Text></FormLabel>
                            <Textarea rows={2} resize="vertical" value={agObs} onChange={e => setAgObs(e.target.value)} placeholder="Motivo da consulta..." />
                          </FormControl>
                        )}
                      </CardBody></Card>
                    )}

                    {agHorario && (
                      <Button type="submit" colorScheme="brand" size="lg" isLoading={agLoading} loadingText="Agendando...">
                        Confirmar agendamento
                      </Button>
                    )}
                  </VStack>
                </form>
              </Box>
            </TabPanel>

            {/* ── Médicos ── */}
            <TabPanel px={0}>
              <Box maxW="md">
                <Heading size="md" mb={6}>Cadastrar médico</Heading>
                <form onSubmit={handleAddMedico}>
                  <Card variant="outline"><CardBody>
                    <VStack spacing={4} align="stretch">
                      <FormControl isRequired>
                        <FormLabel fontSize="sm">Nome completo</FormLabel>
                        <Input value={medNome} onChange={e => setMedNome(e.target.value)} placeholder="Dr. Nome Sobrenome" />
                      </FormControl>
                      <FormControl isRequired>
                        <FormLabel fontSize="sm">CRM</FormLabel>
                        <Input value={medCRM} onChange={e => setMedCRM(e.target.value)} placeholder="SP-123456" />
                      </FormControl>
                      <FormControl isRequired>
                        <FormLabel fontSize="sm">E-mail</FormLabel>
                        <Input type="email" value={medEmail} onChange={e => setMedEmail(e.target.value)} />
                      </FormControl>
                      <FormControl isRequired>
                        <FormLabel fontSize="sm">Senha inicial</FormLabel>
                        <Input type="password" value={medSenha} onChange={e => setMedSenha(e.target.value)} />
                      </FormControl>
                      <FormControl isRequired>
                        <FormLabel fontSize="sm">Especialidade</FormLabel>
                        <Select value={medEsp} onChange={e => setMedEsp(e.target.value)} placeholder="Selecione...">
                          {especialidades.map(e => <option key={e.id} value={e.id}>{e.nome}</option>)}
                        </Select>
                      </FormControl>
                      <FormControl>
                        <FormLabel fontSize="sm">Duração da consulta</FormLabel>
                        <Select value={medDuracao} onChange={e => setMedDuracao(e.target.value)}>
                          {DURACAO_OPCOES.map(d => <option key={d} value={d}>{d} minutos{d === 30 ? " (padrão)" : ""}</option>)}
                        </Select>
                      </FormControl>
                      <Button type="submit" colorScheme="brand" isLoading={medLoading} loadingText="Cadastrando...">
                        Cadastrar médico
                      </Button>
                    </VStack>
                  </CardBody></Card>
                </form>
              </Box>
            </TabPanel>

            {/* ── Especialidades ── */}
            <TabPanel px={0}>
              <Box maxW="md">
                <Heading size="md" mb={6}>Especialidades</Heading>
                <form onSubmit={handleAddEsp}>
                  <Card variant="outline" mb={5}><CardBody>
                    <VStack spacing={4} align="stretch">
                      <FormControl isRequired>
                        <FormLabel fontSize="sm">Nome da especialidade</FormLabel>
                        <Input value={espNome} onChange={e => setEspNome(e.target.value)} placeholder="Ex: Neurologia" />
                      </FormControl>
                      <Button type="submit" colorScheme="brand" isLoading={espLoading} loadingText="Criando...">
                        Criar especialidade
                      </Button>
                    </VStack>
                  </CardBody></Card>
                </form>
                <Text fontSize="xs" fontWeight="bold" textTransform="uppercase" letterSpacing="wider" color="gray.400" mb={3}>
                  Cadastradas
                </Text>
                <VStack spacing={2} align="stretch">
                  {especialidades.map(e => (
                    <Card key={e.id} variant="outline">
                      <CardBody px={4} py={3}>
                        <HStack>
                          <Box w={2} h={2} borderRadius="full" bg="brand.500" flexShrink={0} />
                          <Text fontSize="sm" color="gray.800">{e.nome}</Text>
                        </HStack>
                      </CardBody>
                    </Card>
                  ))}
                </VStack>
              </Box>
            </TabPanel>
          </TabPanels>
        </Tabs>
      </Box>
    </Box>
  );
}

/* ── Shared ───────────────────────────────────────────────────────────────── */

function KpiCard({ label, value, sub, color }: { label: string; value: number; sub: string; color: string }) {
  return (
    <Card variant="outline"><CardBody p={5}>
      <Text fontSize="xs" fontWeight="bold" textTransform="uppercase" letterSpacing="wider" color="gray.400" mb={2}>{label}</Text>
      <Text fontSize="3xl" fontWeight="bold" color={color} mb={1}>{value}</Text>
      <Text fontSize="xs" color="gray.500">{sub}</Text>
    </CardBody></Card>
  );
}

function StatusDonut({ porStatus, total }: { porStatus: Record<string, number>; total: number }) {
  if (total === 0) return <Flex w={20} h={20} borderRadius="full" bg="gray.100" align="center" justify="center"><Text fontSize="xs" color="gray.400">Vazio</Text></Flex>;

  const slices = [
    { key: "Agendada",   color: "#D4870A" },
    { key: "Confirmada", color: "#2E8B57" },
    { key: "Concluida",  color: "#0D7C8F" },
    { key: "Cancelada",  color: "#C0392B" },
  ];

  const r = 30, cx = 40, cy = 40;
  const circ = 2 * Math.PI * r;
  let offset = 0;

  const paths = slices.map(({ key, color }) => {
    const dash = (porStatus[key] ?? 0) / total * circ;
    const el = (
      <circle key={key} cx={cx} cy={cy} r={r} fill="none" stroke={color} strokeWidth={14}
        strokeDasharray={`${dash} ${circ - dash}`} strokeDashoffset={-offset}
        transform={`rotate(-90 ${cx} ${cy})`} />
    );
    offset += dash;
    return el;
  });

  return (
    <svg width={80} height={80} viewBox="0 0 80 80" style={{ flexShrink: 0 }}>
      <circle cx={cx} cy={cy} r={r} fill="none" stroke="#F0F4F8" strokeWidth={14} />
      {paths}
      <text x={cx} y={cy + 1} textAnchor="middle" dominantBaseline="middle" fontSize={11} fontWeight="bold" fill="#2C3E50">
        {Math.round((porStatus["Concluida"] ?? 0) / total * 100)}%
      </text>
    </svg>
  );
}
