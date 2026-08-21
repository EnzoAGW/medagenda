"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Box, Flex, VStack, HStack, Text, Heading, Button, Input, Textarea,
  FormControl, FormLabel, Select,
  Alert, AlertIcon, Badge, Spinner,
} from "@chakra-ui/react";
import { useAuth } from "@/store/auth";
import {
  getEspecialidades, getMedicos, getDisponibilidade, agendarConsulta,
  type Especialidade, type Medico,
} from "@/lib/api";

const STEPS = ["Especialidade", "Médico e data", "Horário", "Confirmar"];

export default function AgendamentoPage() {
  const { token } = useAuth();
  const router = useRouter();

  const [especialidades, setEspecialidades] = useState<Especialidade[]>([]);
  const [medicos, setMedicos] = useState<Medico[]>([]);
  const [slots, setSlots] = useState<string[]>([]);

  const [especialidade, setEspecialidade] = useState<Especialidade | null>(null);
  const [medico, setMedico] = useState<Medico | null>(null);
  const [data, setData] = useState("");
  const [horario, setHorario] = useState("");
  const [observacoes, setObservacoes] = useState("");

  const [loading, setLoading] = useState(false);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [error, setError] = useState("");

  const step = !especialidade ? 0 : !medico || !data ? 1 : !horario ? 2 : 3;

  useEffect(() => {
    if (!token) { router.replace("/login"); return; }
    getEspecialidades().then(setEspecialidades);
  }, [token, router]);

  useEffect(() => {
    if (!especialidade) return;
    getMedicos(especialidade.id).then(setMedicos);
    setMedico(null); setData(""); setHorario(""); setSlots([]);
  }, [especialidade]);

  useEffect(() => {
    if (!medico || !data) return;
    setHorario("");
    setSlotsLoading(true);
    getDisponibilidade(medico.id, data).then(setSlots).finally(() => setSlotsLoading(false));
  }, [medico, data]);

  async function handleAgendar() {
    if (!token || !medico || !data || !horario) return;
    setLoading(true); setError("");
    try {
      const [h, m] = horario.split(":").map(Number);
      const dt = new Date(data);
      dt.setHours(h, m, 0, 0);
      await agendarConsulta(token, medico.id, dt.toISOString(), observacoes || undefined);
      router.replace("/consultas");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao agendar.");
    } finally {
      setLoading(false);
    }
  }

  const today = new Date().toISOString().split("T")[0];

  return (
    <Box minH="100vh" bg="gray.50">
      {/* Header */}
      <Box bg="white" borderBottomWidth="1px" borderColor="gray.200" position="sticky" top={0} zIndex={10}>
        <Flex maxW="2xl" mx="auto" px={6} h="64px" align="center" gap={4}>
          <Button
            variant="outline"
            size="sm"
            borderRadius="xl"
            colorScheme="gray"
            onClick={() => router.back()}
            aria-label="Voltar"
            px={3}
          >
            ←
          </Button>
          <Text fontWeight="semibold" color="gray.800">Nova consulta</Text>
        </Flex>
      </Box>

      <Box maxW="2xl" mx="auto" px={6} py={8}>
        {/* Stepper */}
        <Flex mb={8} align="center">
          {STEPS.map((label, i) => {
            const done = i < step;
            const active = i === step;
            return (
              <Flex key={label} align="center" flex={i < STEPS.length - 1 ? 1 : undefined}>
                <VStack spacing={1} minW={0}>
                  <Flex
                    w={8} h={8} borderRadius="full" align="center" justify="center"
                    fontWeight="bold" fontSize="xs"
                    bg={done ? "brand.500" : "white"}
                    color={done ? "white" : active ? "brand.500" : "gray.300"}
                    borderWidth="2px"
                    borderColor={done ? "brand.500" : active ? "brand.500" : "gray.200"}
                  >
                    {done ? "✓" : i + 1}
                  </Flex>
                  <Text
                    fontSize="xs" fontWeight="medium" display={{ base: "none", sm: "block" }}
                    color={active ? "brand.500" : done ? "gray.700" : "gray.400"}
                    whiteSpace="nowrap"
                  >
                    {label}
                  </Text>
                </VStack>
                {i < STEPS.length - 1 && (
                  <Box flex={1} h="2px" bg={done ? "brand.500" : "gray.200"} mx={2} mb={5} />
                )}
              </Flex>
            );
          })}
        </Flex>

        {error && (
          <Alert status="error" borderRadius="xl" mb={6} fontSize="sm">
            <AlertIcon />
            {error}
          </Alert>
        )}

        <VStack spacing={4} align="stretch">
          {/* Step 1 — Especialidade */}
          <StepCard title="1. Especialidade" done={step > 0}>
            {step > 0 && especialidade ? (
              <Flex align="center" justify="space-between">
                <Badge colorScheme="brand" borderRadius="full" px={3} py={1}>{especialidade.nome}</Badge>
                <Button size="xs" variant="link" colorScheme="brand" onClick={() => setEspecialidade(null)}>Alterar</Button>
              </Flex>
            ) : (
              <Flex flexWrap="wrap" gap={2}>
                {especialidades.map((e) => (
                  <Button
                    key={e.id}
                    size="sm"
                    variant="outline"
                    colorScheme="gray"
                    borderRadius="xl"
                    onClick={() => setEspecialidade(e)}
                    _hover={{ borderColor: "brand.500", color: "brand.600" }}
                  >
                    {e.nome}
                  </Button>
                ))}
              </Flex>
            )}
          </StepCard>

          {/* Step 2 — Médico + Data */}
          {especialidade && (
            <StepCard title="2. Médico e data" done={step > 1}>
              {step > 1 && medico && data ? (
                <Flex align="center" justify="space-between">
                  <Box>
                    <Text fontWeight="medium" color="gray.800">{medico.nome}</Text>
                    <Text fontSize="sm" color="gray.500">
                      {new Date(data + "T12:00:00").toLocaleDateString("pt-BR", { dateStyle: "long" })}
                    </Text>
                  </Box>
                  <Button size="xs" variant="link" colorScheme="brand" onClick={() => { setMedico(null); setData(""); setHorario(""); }}>Alterar</Button>
                </Flex>
              ) : (
                <VStack spacing={4} align="stretch">
                  <FormControl>
                    <FormLabel fontSize="sm">Médico</FormLabel>
                    <Select
                      value={medico?.id ?? ""}
                      onChange={(e) => {
                        const found = medicos.find((m) => m.id === Number(e.target.value)) ?? null;
                        setMedico(found); setHorario("");
                      }}
                    >
                      <option value="">Selecione um médico</option>
                      {medicos.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.nome} — CRM {m.crm} ({m.duracaoConsultaMinutos}min)
                        </option>
                      ))}
                    </Select>
                    {medico && (
                      <Text fontSize="xs" color="gray.500" mt={1}>
                        Consultas de {medico.duracaoConsultaMinutos} minutos
                      </Text>
                    )}
                  </FormControl>
                  <FormControl>
                    <FormLabel fontSize="sm">Data da consulta</FormLabel>
                    <Input type="date" min={today} value={data} onChange={(e) => setData(e.target.value)} />
                  </FormControl>
                </VStack>
              )}
            </StepCard>
          )}

          {/* Step 3 — Horário */}
          {especialidade && medico && data && (
            <StepCard title="3. Horário disponível" done={step > 2}>
              {step > 2 && horario ? (
                <Flex align="center" justify="space-between">
                  <Badge colorScheme="brand" borderRadius="full" px={3} py={1} fontSize="sm">{horario}</Badge>
                  <Button size="xs" variant="link" colorScheme="brand" onClick={() => setHorario("")}>Alterar</Button>
                </Flex>
              ) : slotsLoading ? (
                <Flex align="center" gap={2}><Spinner size="sm" color="brand.500" /><Text fontSize="sm" color="gray.500">Verificando disponibilidade...</Text></Flex>
              ) : slots.length === 0 ? (
                <Alert status="warning" borderRadius="xl" fontSize="sm"><AlertIcon />Nenhum horário disponível para esta data.</Alert>
              ) : (
                <Box display="grid" gridTemplateColumns="repeat(auto-fill, minmax(72px, 1fr))" gap={2}>
                  {slots.map((s) => (
                    <Button
                      key={s}
                      size="sm"
                      variant={horario === s ? "solid" : "outline"}
                      colorScheme={horario === s ? "brand" : "gray"}
                      borderRadius="xl"
                      onClick={() => setHorario(s)}
                    >
                      {s}
                    </Button>
                  ))}
                </Box>
              )}
            </StepCard>
          )}

          {/* Step 4 — Confirmar */}
          {horario && (
            <StepCard title="4. Confirmar" done={false}>
              <Box bg="brand.50" borderRadius="xl" p={4} mb={4}>
                <VStack spacing={2} align="stretch">
                  <SummaryRow label="Especialidade" value={especialidade!.nome} />
                  <SummaryRow label="Médico"        value={`${medico!.nome} (${medico!.duracaoConsultaMinutos}min)`} />
                  <SummaryRow label="Data"          value={new Date(data + "T12:00:00").toLocaleDateString("pt-BR", { dateStyle: "long" })} />
                  <SummaryRow label="Horário"       value={horario} />
                </VStack>
              </Box>
              <FormControl mb={4}>
                <FormLabel fontSize="sm">
                  Observações <Text as="span" color="gray.400" fontWeight="normal">(opcional)</Text>
                </FormLabel>
                <Textarea
                  rows={3}
                  resize="vertical"
                  placeholder="Descreva brevemente o motivo da consulta..."
                  value={observacoes}
                  onChange={(e) => setObservacoes(e.target.value)}
                />
              </FormControl>
              <Button
                colorScheme="brand"
                size="lg"
                w="full"
                isLoading={loading}
                loadingText="Agendando..."
                onClick={handleAgendar}
              >
                Confirmar agendamento
              </Button>
            </StepCard>
          )}
        </VStack>
      </Box>
    </Box>
  );
}

function StepCard({ title, done, children }: { title: string; done: boolean; children: React.ReactNode }) {
  return (
    <Box
      bg="white" borderRadius="2xl" borderWidth="1px"
      borderColor={done ? "brand.200" : "gray.200"}
      p={5}
    >
      <Text fontSize="sm" fontWeight="semibold" color="gray.800" mb={4}>{title}</Text>
      {children}
    </Box>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <HStack justify="space-between" fontSize="sm">
      <Text color="gray.500">{label}</Text>
      <Text fontWeight="semibold" color="gray.800">{value}</Text>
    </HStack>
  );
}
